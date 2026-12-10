/**
 * Cookieless usage counts (contract: docs/analytics-events.md). Events are queued and sent in one beacon
 * when the tab hides. Nothing here records which surah, ayah or page is read, and no id leaves the device.
 */
export type Screen = 'home' | 'surah' | 'ayah' | 'page' | 'library' | 'search' | 'topics' | 'settings' | 'other'

export interface TrackFields {
  d1?: string
  d2?: string
  ref?: string
  utm?: string
  lang?: string
  gap?: string
  display?: string
  nd?: 0 | 1
  nw?: 0 | 1
  nm?: 0 | 1
  v?: number
  v2?: number
  v3?: number
  k?: string
  f?: string
  j?: string
  en?: number
  sc?: number
  rev?: number
}

const ENDPOINT = '/api/e'
const MAX_BATCH = 20
const MAX_JOURNEY = 12
const VISIT_IDLE_MS = 30 * 60 * 1000
const INPUT_WINDOW_MS = 60 * 1000
const VISIT_KEY = 'qa:read:visit'

const queue: Array<Record<string, unknown>> = []
let path = '/'
let getLang: () => string = () => ''

export function setLang(getter: () => string) {
  getLang = getter
}

/** Route template for a matched route path; only the contract's read templates are ever returned, never route.path */
export function routeTemplate(matchedPath: string | undefined, params: Record<string, unknown> = {}): string {
  if (!matchedPath) return '/:other'
  // Nuxt's matched paths carry regex groups and optional marks, e.g. /:id(\d+)/:ayah(\d+)? and /page/:pageNumber()
  const path = matchedPath.replace(/\([^)]*\)/g, '').replace(/[?*+]/g, '')
  if (path === '/') return '/'
  if (path === '/:id/:ayah' || path === '/:id') return params.ayah ? '/:surah/:ayah' : '/:surah'
  if (path === '/page/:pageNumber') return '/page/:page'
  if (path === '/reader/recent') return '/reader/recent'
  return '/:other'
}

export interface RouteKey {
  template: string
  surah: string
}

const SURAH_TEMPLATES = ['/:surah', '/:surah/:ayah']

export function routeKey(matchedPath: string | undefined, params: Record<string, unknown> = {}): RouteKey {
  const template = routeTemplate(matchedPath, params)
  return { template, surah: SURAH_TEMPLATES.includes(template) ? String(params.id ?? '') : '' }
}

/** A pageview only when the template or the surah changes; ayah scrolling and Mushaf page turns are reading inside one screen */
export function isNewScreen(previous: RouteKey | null, next: RouteKey): boolean {
  if (!previous) return true
  if (SURAH_TEMPLATES.includes(previous.template) && SURAH_TEMPLATES.includes(next.template)) return previous.surah !== next.surah
  return previous.template !== next.template || previous.surah !== next.surah
}

export function screenOf(template: string): Screen {
  if (template === '/') return 'home'
  if (template === '/:surah') return 'surah'
  if (template === '/:surah/:ayah') return 'ayah'
  if (template === '/page/:page') return 'page'
  if (template === '/library') return 'library'
  if (template === '/search') return 'search'
  if (template === '/topics') return 'topics'
  return 'other'
}

export function enabled() {
  if (!import.meta.client || import.meta.dev) return false
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  return !nav.webdriver && nav.doNotTrack !== '1' && !nav.globalPrivacyControl
}

export function flush() {
  if (!queue.length) return
  // One event per request: Analytics Engine samples the data points of a single invocation, so batches lose rows
  const body = JSON.stringify(queue.splice(0, 1))
  if (queue.length) flush()
  try {
    if (navigator.sendBeacon?.(ENDPOINT, body)) return
  }
  catch {
    // Falls back to fetch
  }
  fetch(ENDPOINT, { method: 'POST', body, keepalive: true }).catch(() => {})
}

export function track(event: string, fields: TrackFields = {}) {
  if (!enabled()) return
  const display = window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser'
  queue.push({ e: event, p: path, lang: getLang() || '', display, ...fields })
  if (queue.length >= MAX_BATCH) flush()
}

// ── Visit summary ──

interface Visit {
  key: string
  features: Set<string>
  journey: string[]
  screens: number
  entry: Screen | ''
  exit: Screen | ''
  engaged: number
  rev: number
}

let visit: Visit | null = null
let lastActive = 0
let lastInput = 0
let playing = false
let ticker: ReturnType<typeof setInterval> | undefined
let sentSignature = ''
let lastMode = ''
let closed = false
let base: Screen = 'other'
const OVERLAYS: Screen[] = ['library', 'settings']

function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(bytes, b => (b % 36).toString(36)).join('')
}

function newVisit(): Visit {
  lastMode = ''
  return { key: randomKey(), features: new Set(), journey: [], screens: 0, entry: '', exit: '', engaged: 0, rev: 0 }
}

function saveVisit(v: Visit) {
  try {
    sessionStorage.setItem(VISIT_KEY, JSON.stringify({ ...v, features: [...v.features], t: lastActive, closed }))
  }
  catch {
    // Kept in memory for this load
  }
}

/** A visit ends after 30 minutes without activity; its state lives in sessionStorage only */
function currentVisit(): Visit {
  const now = Date.now()
  if (!visit) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? 'null') as (Omit<Visit, 'features'> & { features: string[], t: number, closed?: boolean }) | null
      // closed: false means the tab never fired pagehide, so this is a duplicated or opener-spawned tab
      if (stored?.key && stored.closed === true && now - stored.t <= VISIT_IDLE_MS) {
        visit = { ...stored, features: new Set(stored.features) }
        lastActive = stored.t
        closed = false
        saveVisit(visit)
      }
    }
    catch {
      // A new visit starts instead
    }
  }
  if (visit && now - lastActive > VISIT_IDLE_MS) sendSession()
  if (!visit || now - lastActive > VISIT_IDLE_MS) visit = newVisit()
  lastActive = now
  return visit
}

/** Marks the stored visit as closed (pagehide) or adopted again (load, back/forward cache restore) */
export function setClosed(value: boolean) {
  if (!enabled()) return
  closed = value
  if (visit) saveVisit(visit)
}

/** Back in the foreground or on input: after a long absence this is a new visit that starts on the screen shown. Returns true for a new visit */
export function resumeVisit(current: Screen = base): boolean {
  if (!enabled()) return false
  const before = visit
  const v = currentVisit()
  if (v === before) return false
  if (!v.entry) screen(current)
  return true
}

export function setPath(template: string) {
  path = template
}

export function setPlaying(value: boolean) {
  playing = value
}

/** Opening a screen or overlay; closing one is not a screen */
export function screen(name: Screen) {
  if (!enabled()) return
  const v = currentVisit()
  if (!OVERLAYS.includes(name)) base = name
  if (!v.entry) v.entry = name
  v.exit = name
  if (v.journey[v.journey.length - 1] !== name) {
    v.screens++
    if (v.journey.length < MAX_JOURNEY) v.journey.push(name)
  }
  saveVisit(v)
}

/** An overlay closed: the exit screen is the reading screen underneath again; the journey keeps the overlay */
export function closeOverlay() {
  if (!enabled() || !visit) return
  visit.exit = base
  saveVisit(visit)
}

/** One use of a named feature; also kept in the visit's feature set */
export function feature(name: string) {
  if (!enabled()) return
  const v = currentVisit()
  v.features.add(name)
  saveVisit(v)
  track('feature', { d1: name })
}

/** Reading mode entered; the same mode twice in a row counts once */
export function trackMode(mode: 'verse' | 'mushaf' | 'book') {
  if (mode === lastMode) return
  lastMode = mode
  feature(`mode_${mode}`)
}

export function listAdd(kind: 'bookmark' | 'memorise') {
  track('list_add', { d1: kind })
  feature(kind)
}

export function shared(kind: 'image' | 'link' | 'text') {
  track('share', { d1: kind })
  feature('share')
}

export function sendSession() {
  if (!enabled() || !visit) return
  const v = visit
  const signature = `${v.key}|${v.engaged}|${v.screens}|${v.features.size}|${v.exit}`
  if (signature === sentSignature) return
  sentSignature = signature
  track('session', {
    d1: v.entry,
    d2: v.exit,
    k: v.key,
    f: [...v.features].sort().join(','),
    j: v.journey.join('>'),
    en: v.engaged,
    sc: v.screens,
    rev: ++v.rev,
  })
  saveVisit(v)
}

/** Counts engaged seconds: tab visible, and input in the last 60s or recitation playing */
export function startEngagement(onActive: () => void) {
  if (!enabled()) return
  // Scroll fires every frame; engagement only needs one-second resolution
  const onInput = () => {
    const now = Date.now()
    if (now - lastInput < 1000) return
    onActive()
    lastInput = now
    lastActive = now
  }
  for (const type of ['scroll', 'pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(type, onInput, { passive: true, capture: true })
  }
  const start = () => {
    clearInterval(ticker)
    ticker = setInterval(() => {
      if (playing) lastActive = Date.now()
      if (Date.now() - lastInput < INPUT_WINDOW_MS || playing) currentVisit().engaged++
    }, 1000)
  }
  const stop = () => clearInterval(ticker)
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? start() : stop()))
  if (document.visibilityState === 'visible') start()
}

export function useTrack() {
  return { track, feature, screen, trackMode }
}
