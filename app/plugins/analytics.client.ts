import type { RouteLocationNormalized } from 'vue-router'
import type { RouteKey } from '~/composables/useTrack'
import { useRecitationStore } from '~/stores/recitationStore'
import { enabled, feature, flush, isNewScreen, resumeVisit, routeKey, screen, screenOf, sendSession, setClosed, setLang, setPath, setPlaying, startEngagement, track } from '~/composables/useTrack'

const MIN_AUDIO_SECONDS = 5
const READING_ROUTES = ['/:surah', '/:surah/:ayah', '/page/:page']

function store(key: string, value?: string) {
  try {
    if (value === undefined) return window.localStorage.getItem(`qa:read:${key}`)
    window.localStorage.setItem(`qa:read:${key}`, value)
  }
  catch {
    // Without storage every visit counts as new, never as an error
  }
  return null
}

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** Days since the last visit, as a bucket; the date itself stays on the device */
function gapBucket(last: string | null, today: string) {
  if (!last) return 'new'
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000)
  if (!Number.isFinite(days) || days <= 0) return '0'
  if (days === 1) return '1'
  if (days <= 7) return '2-7'
  if (days <= 30) return '8-30'
  return '30+'
}

export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.dev || !enabled()) return

  const router = useRouter()
  const i18n = nuxtApp.$i18n as { locale: { value: string } }
  setLang(() => i18n.locale.value)
  let first = true
  let last: RouteKey | null = null
  let countedDay = ""

  const keyOf = (route: RouteLocationNormalized) => routeKey(route.matched[0]?.path, route.params)

  function sendPageview(template: string, withGap: boolean) {
    const today = localDate()
    const week = isoWeek()
    const month = today.slice(0, 7)
    const fields: Parameters<typeof track>[1] = {
      nd: store('day') === today ? 0 : 1,
      nm: store('month') === month ? 0 : 1,
      nw: 0,
    }
    store('day', today)
    countedDay = today
    store('month', month)
    if (READING_ROUTES.includes(template)) {
      fields.nw = store('week') === week ? 0 : 1
      store('week', week)
    }
    if (withGap) {
      fields.gap = gapBucket(store('last'), today)
      store('last', today)
    }
    if (first) {
      first = false
      const referrer = document.referrer && new URL(document.referrer).hostname.toLowerCase()
      if (referrer && referrer !== location.hostname && referrer !== 'quran.in.th' && !referrer.endsWith('.quran.in.th')) fields.ref = referrer
      const utm = new URLSearchParams(location.search).get('utm_source')
      if (utm) fields.utm = utm.toLowerCase().slice(0, 32)
    }
    track('pageview', fields)
  }

  function navigated(route: RouteLocationNormalized) {
    const next = keyOf(route)
    const changed = isNewScreen(last, next)
    const isFirst = !last
    last = next
    if (!changed) {
      setPath(next.template)
      return
    }
    flushAudio()
    setPath(next.template)
    screen(screenOf(next.template))
    sendPageview(next.template, isFirst)
  }

  router.afterEach((to, _from, failure) => {
    if (!failure) navigated(to)
  })
  void router.isReady().then(() => {
    if (!last) navigated(router.currentRoute.value)
  })

  // Back from memory (installed apps stay open for days): a new day or a new visit counts again
  function resume() {
    if (!last) return
    const newVisit = resumeVisit(screenOf(last.template))
    if (newVisit || countedDay !== localDate()) sendPageview(last.template, true)
  }

  // Recitation: seconds actually played, sent when it stops, the route changes or the tab hides
  const recitation = useRecitationStore(nuxtApp.$pinia as never)
  let playedMs = 0
  let playingSince = 0

  function flushAudio() {
    if (playingSince) {
      playedMs += performance.now() - playingSince
      playingSince = performance.now()
    }
    const seconds = Math.floor(playedMs / 1000)
    if (seconds < MIN_AUDIO_SECONDS) return
    playedMs -= seconds * 1000
    track('audio', { v: seconds })
  }

  watch(() => recitation.status, (status, previous) => {
    const isPlaying = status === 'playing'
    setPlaying(isPlaying)
    if (isPlaying && !playingSince) playingSince = performance.now()
    if (!isPlaying && playingSince) {
      playedMs += performance.now() - playingSince
      playingSince = 0
      flushAudio()
    }
    if (previous === 'idle' && status !== 'idle') feature('audio')
  })

  const { footnotePopoverOpen } = useFootnotePopover()
  watch(footnotePopoverOpen, (open) => {
    if (open) feature('footnote')
  })

  // Web vitals, once, on the first hide. INP is approximated by the slowest interaction.
  let lcp = 0
  let inp = 0
  let cls = 0
  let vitalsSent = false
  function observe(type: string, onEntry: (entry: PerformanceEntry) => void, options: PerformanceObserverInit = {}) {
    try {
      new PerformanceObserver(list => list.getEntries().forEach(onEntry)).observe({ type, buffered: true, ...options })
    }
    catch {
      // Not supported in this browser
    }
  }
  observe('largest-contentful-paint', entry => (lcp = entry.startTime))
  observe('layout-shift', (entry) => {
    const shift = entry as PerformanceEntry & { value: number, hadRecentInput: boolean }
    if (!shift.hadRecentInput) cls += shift.value
  })
  observe('event', (entry) => {
    const timing = entry as PerformanceEntry & { interactionId?: number }
    if (timing.interactionId) inp = Math.max(inp, entry.duration)
  }, { durationThreshold: 40 } as PerformanceObserverInit)

  function onHide() {
    flushAudio()
    if (!vitalsSent) {
      vitalsSent = true
      track('vitals', { v: Math.round(lcp), v2: Math.round(inp), v3: Math.round(cls * 1000) })
    }
    sendSession()
    flush()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onHide()
    else resume()
  })
  window.addEventListener('pagehide', () => {
    onHide()
    setClosed(true)
  })
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return
    setClosed(false)
    resume()
  })

  startEngagement(resume)
})
