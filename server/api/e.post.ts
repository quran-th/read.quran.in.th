/**
 * Cookieless usage counts into Workers Analytics Engine; the slot layout and privacy rules are in
 * docs/analytics-events.md. The user agent is read only to drop bots and to pick a device and browser
 * class, then discarded. The answer is always 204 so a beacon never learns why an event was dropped.
 */
const SITE = 'read'
const MAX_BODY = 8 * 1024
const MAX_EVENTS = 20
const MAX_STRING = 64
const MAX_UTM = 32
const MAX_JOURNEY = 12
const MAX_SECONDS = 24 * 60 * 60

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|facebot|bingpreview|pingdom|gtmetrix|monitor|uptime|curl|wget|python-requests|axios|node-fetch|go-http-client|okhttp|java\/|httpclient|scrapy|phantom|puppeteer|playwright|selenium|chrome-lighthouse|pagespeed|validator|archive|fetcher|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|embedly|skypeuripreview|vkshare|yandex|baidu|duckduck|ahrefs|semrush|mj12|dotbot/i

const SCREENS = ['home', 'surah', 'ayah', 'page', 'library', 'settings', 'other']
const FEATURES = [
  'mode_verse', 'mode_mushaf', 'mode_book', 'page_translation',
  'audio', 'reciter_change',
  'translation_change', 'settings', 'font_change', 'theme_change',
  'share', 'bookmark', 'memorise', 'library',
  'hifz',
  'search', 'surah_picker', 'juz_list',
  'footnote', 'report', 'tour', 'install', 'sign_in', 'update',
]
// Allowed `d1` per event; an empty list means d1 must be empty
const D1_VALUES: Record<string, readonly string[]> = {
  pageview: [],
  audio: [],
  share: ['image', 'link', 'text'],
  list_add: ['bookmark', 'memorise'],
  pwa_install: [],
  vitals: [],
  feature: FEATURES,
  session: SCREENS,
}
const VISIT_KEY = /^[a-z0-9]{8,32}$/
const GAPS = ['new', '0', '1', '2-7', '8-30', '30+']

function device(ua: string) {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet'
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile'
  return 'desktop'
}

function browser(ua: string) {
  if (/\bLine\//i.test(ua)) return 'line'
  if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram/i.test(ua)) return 'facebook'
  if (/Edg(e|A|iOS)?\//.test(ua)) return 'edge'
  if (/SamsungBrowser/i.test(ua)) return 'samsung'
  if (/Firefox|FxiOS/i.test(ua)) return 'firefox'
  if (/Chrome|CriOS/i.test(ua)) return 'chrome'
  if (/Safari/i.test(ua)) return 'safari'
  return 'other'
}

function text(value: unknown, max = MAX_STRING) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function flag(value: unknown) {
  return value === 1 || value === true ? 1 : 0
}

function amount(value: unknown, max: number) {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), max) : 0
}

export default defineEventHandler(async (event) => {
  setResponseStatus(event, 204)

  const headers = getRequestHeaders(event)
  const ua = headers['user-agent'] ?? ''
  if (headers.dnt === '1' || headers['sec-gpc'] === '1' || !ua || BOT.test(ua)) return null

  const env = event.context.cloudflare?.env
  const dataset = env?.EVENTS as AnalyticsEngineDataset | undefined
  const host = getRequestURL(event).hostname
  if (!dataset || host === 'localhost' || host === '127.0.0.1') return null

  let batch: unknown
  try {
    const body = await readRawBody(event, 'utf8')
    if (!body || body.length > MAX_BODY) return null
    batch = JSON.parse(body)
  }
  catch {
    return null
  }
  if (!Array.isArray(batch)) return null

  const country = text((event.context.cloudflare as { request?: { cf?: { country?: string } } } | undefined)?.request?.cf?.country, 2).toUpperCase()
  const deviceClass = device(ua)
  const browserFamily = browser(ua)

  for (const raw of batch.slice(0, MAX_EVENTS)) {
    if (!raw || typeof raw !== 'object') continue
    const e = raw as Record<string, unknown>
    const name = text(e.e)
    const allowed = Object.hasOwn(D1_VALUES, name) ? D1_VALUES[name]! : null
    if (!allowed) continue
    // Route templates only: a digit means a real surah, ayah or page number leaked in, so no path is kept
    const rawPath = text(e.p)
    const path = rawPath.startsWith('/') && !/\d/.test(rawPath) ? rawPath : ''
    const d1 = text(e.d1)
    if (allowed.length ? !allowed.includes(d1) : d1) continue
    const refHost = text(e.ref).toLowerCase()
    const gap = text(e.gap)
    const display = text(e.display)
    const lang = text(e.lang)

    const blobs = [
      name,
      path,
      d1,
      '',
      /^[a-z0-9.-]+$/.test(refHost) ? refHost : '',
      text(e.utm, MAX_UTM).toLowerCase(),
      country,
      deviceClass,
      display === 'standalone' ? 'standalone' : 'browser',
      lang === 'en' ? 'en' : 'th',
      name === 'pageview' && GAPS.includes(gap) ? gap : '',
      browserFamily,
    ]
    const doubles = [
      1,
      flag(e.nd),
      flag(e.nw),
      flag(e.nm),
      amount(e.v, name === 'audio' ? MAX_SECONDS : 600000),
      amount(e.v2, 600000),
      amount(e.v3, 600000),
    ]

    if (name === 'session') {
      const d2 = text(e.d2)
      const visit = text(e.k)
      const journey = text(e.j, 128).split('>').filter(s => SCREENS.includes(s)).slice(0, MAX_JOURNEY)
      if (!SCREENS.includes(d2) || !VISIT_KEY.test(visit)) continue
      const features = [...new Set(text(e.f, 512).split(',').filter(f => FEATURES.includes(f)))].sort()
      blobs[3] = d2
      blobs.push(visit, features.join(','), journey.join('>'))
      doubles.push(amount(e.en, MAX_SECONDS), amount(e.sc, 100000), amount(e.rev, 100000))
    }
    dataset.writeDataPoint({ indexes: [SITE], blobs, doubles })
  }
  return null
})
