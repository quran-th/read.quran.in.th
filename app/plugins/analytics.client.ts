import type { RouteLocationNormalized } from 'vue-router'
import { useRecitationStore } from '~/stores/recitationStore'
import { feature, flush, resumeVisit, routeTemplate, screen, screenOf, sendSession, setPath, setPlaying, startEngagement, track } from '~/composables/useTrack'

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
  if (import.meta.dev) return

  const router = useRouter()
  const i18n = nuxtApp.$i18n as { locale: { value: string } }
  let first = true
  let started = false

  function pageview(route: RouteLocationNormalized) {
    const template = routeTemplate(route.matched[0]?.path ?? route.path, route.params)
    setPath(template)
    flushAudio()
    screen(screenOf(template))

    const today = localDate()
    const week = isoWeek()
    const month = today.slice(0, 7)
    const fields: Parameters<typeof track>[1] = {
      lang: i18n.locale.value,
      display: window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
      nd: store('day') === today ? 0 : 1,
      nm: store('month') === month ? 0 : 1,
      nw: 0,
    }
    store('day', today)
    store('month', month)
    if (READING_ROUTES.includes(template)) {
      fields.nw = store('week') === week ? 0 : 1
      store('week', week)
    }
    if (first) {
      first = false
      fields.gap = gapBucket(store('last'), today)
      store('last', today)
      const referrer = document.referrer && new URL(document.referrer).hostname.toLowerCase()
      if (referrer && referrer !== location.hostname) fields.ref = referrer
      const utm = new URLSearchParams(location.search).get('utm_source')
      if (utm) fields.utm = utm.toLowerCase().slice(0, 32)
    }
    track('pageview', fields)
  }

  router.afterEach((to, from, failure) => {
    if (failure || (started && to.path === from.path)) return
    started = true
    pageview(to)
  })
  void router.isReady().then(() => {
    if (started) return
    started = true
    pageview(router.currentRoute.value)
  })

  // Recitation: seconds actually played, sent when it stops, the route changes or the tab hides
  const recitation = useRecitationStore(nuxtApp.$pinia as never)
  let playedMs = 0
  let playingSince = 0

  function flushAudio() {
    if (playingSince) {
      playedMs += performance.now() - playingSince
      playingSince = performance.now()
    }
    const seconds = Math.round(playedMs / 1000)
    playedMs = 0
    if (seconds >= MIN_AUDIO_SECONDS) track('audio', { v: seconds })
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
    else resumeVisit(screenOf(routeTemplate(router.currentRoute.value.matched[0]?.path ?? '/', router.currentRoute.value.params)))
  })
  window.addEventListener('pagehide', onHide)

  startEngagement()
})
