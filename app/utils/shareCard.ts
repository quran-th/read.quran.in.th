import { thaiLineSegments } from '~/utils/thaiWordBreak'

export type ShareCardFormat = 'story' | 'post' | 'square' | 'landscape' | 'wide'

export const SHARE_CARD_SIZES: Record<ShareCardFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
  landscape: { width: 1440, height: 1080 },
  wide: { width: 1920, height: 1080 },
}

export interface ShareCardBackground {
  base: string
  /** Up to four colours, placed at BLOB_SPOTS */
  blobs: string[]
  /** Black overlay strength that keeps light text readable on bright meshes */
  scrim?: number
}

export interface ShareCardGlyph {
  /** QCF V2 glyph code (one word, or the end-of-ayah marker) */
  code: string
  page: number
  isEnd?: boolean
}

export interface ShareCardAyah {
  verseNumber: number
  /** QCF V2 glyphs, drawn with the per-page fonts the reader uses */
  glyphs: ShareCardGlyph[]
  /** Plain Arabic, drawn in UthmanicHafs only when the glyph data is missing */
  arabicText: string
  translation: string
}

export interface ShareCardContent {
  surahName: string
  /** Thai meaning of the surah name, drawn under the reference */
  surahMeaning?: string
  surahNumber: number
  ayahs: ShareCardAyah[]
  sourceName?: string
}

export interface ShareCardStyle {
  format: ShareCardFormat
  background: ShareCardBackground
  textColor: string
  showArabic: boolean
  showTranslation: boolean
  textScale: number
  /** Translation token indexes that start a new line, chosen by the reader */
  lineBreaks?: ReadonlySet<number>
}

/** The quran.in.th lockup: "quran" in bold, ".in.th" regular */
const BRAND_BOLD = 'quran'
const BRAND_REST = '.in.th'

const ARABIC_FONT = 'UthmanicHafs'
const THAI_FONT = '"Sarabun", "IBM Plex Sans Thai", sans-serif'
const BRAND_FONT = '"IBM Plex Sans Thai", sans-serif'
const ARABIC_LINE = 1.95
const ARABIC_GAP = 0.18
const THAI_LINE = 1.62
const MIN_ARABIC_PX = 40
const MIN_THAI_PX = 28

export const QCF_SHARE_VERSION = 'v2'

/** Same face names as useQcfFont, so a page the reader already loaded is reused */
export function qcfFamily(page: number) {
  return `p${page}-${QCF_SHARE_VERSION}`
}

const qcfLoads = new Map<number, Promise<void>>()
export function loadQcfPages(pages: number[], assetsBaseUrl: string) {
  return Promise.allSettled(pages.map((page) => {
    let pending = qcfLoads.get(page)
    if (!pending) {
      const family = qcfFamily(page)
      const already = [...document.fonts].some((f) => f.family.replace(/["']/g, '') === family && f.status === 'loaded')
      const base = `${assetsBaseUrl}/fonts/hafs/${QCF_SHARE_VERSION}`
      pending = already
        ? Promise.resolve()
        : (() => {
            const face = new FontFace(family, `url('${base}/woff2/p${page}.woff2') format('woff2'), url('${base}/ttf/p${page}.ttf') format('truetype')`)
            document.fonts.add(face)
            return face.load().then(() => undefined)
          })()
      pending.catch(() => qcfLoads.delete(page))
      qcfLoads.set(page, pending)
    }
    return pending
  }))
}

export async function loadShareCardFonts() {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.allSettled([
    document.fonts.load(`48px ${ARABIC_FONT}`, 'هُوَ ٱلَّذِيٓ'),
    document.fonts.load(`400 40px Sarabun`, 'คำแปล'),
    document.fonts.load(`500 40px Sarabun`, 'คำแปล'),
    document.fonts.load(`700 40px "IBM Plex Sans Thai"`, 'quran'),
    document.fonts.load(`400 40px "IBM Plex Sans Thai"`, '.in.th'),
  ])
}

export function stripFootnoteMarkers(text: string) {
  return text.replace(/\s*\(\*\d+\*\)/g, '').replace(/\s{2,}/g, ' ').trim()
}

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = Number.parseInt(full.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgba(hex: string, alpha: number) {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Relative luminance, for picking readable text on a custom background */
export function luminance(hex: string) {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = parseHex(hex).map((v) => v / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function hslToHex(h: number, s: number, l: number) {
  const hue = ((h % 360) + 360) % 360
  const k = (n: number) => (n + hue / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`
}

/** A mesh of neighbouring hues around the picked colour, so a custom background still has depth */
export function backgroundFromColor(color: string): ShareCardBackground {
  const [h, s, l] = hexToHsl(color)
  const sat = Math.max(s, 0.25)
  return {
    base: color,
    blobs: [
      hslToHex(h - 28, sat, Math.min(0.88, l + 0.14)),
      hslToHex(h + 32, sat * 0.95, Math.max(0.1, l - 0.08)),
      hslToHex(h + 14, Math.min(1, sat * 1.1), Math.min(0.9, l + 0.08)),
      hslToHex(h - 12, sat * 0.9, Math.max(0.08, l - 0.14)),
    ],
  }
}

let grainCanvas: HTMLCanvasElement | null = null
function grainPattern(ctx: CanvasRenderingContext2D) {
  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas')
    grainCanvas.width = grainCanvas.height = 160
    const g = grainCanvas.getContext('2d')!
    const img = g.createImageData(160, 160)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
  }
  return ctx.createPattern(grainCanvas, 'repeat')
}

// Blob centres as fractions of the card: top-left, right, bottom-left, bottom-right
const BLOB_SPOTS: [number, number, number][] = [
  [0.08, 0.12, 0.62],
  [0.98, 0.38, 0.58],
  [0.12, 0.82, 0.6],
  [0.86, 0.98, 0.55],
]

/**
 * Paints the mesh on a tiny canvas and scales it up: the smoothing gives the soft blur
 * of a mesh gradient without ctx.filter, which Safari does not support.
 */
function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number, bg: ShareCardBackground) {
  const small = document.createElement('canvas')
  small.width = Math.round(w / 24)
  small.height = Math.round(h / 24)
  const sctx = small.getContext('2d')!
  const sw = small.width
  const sh = small.height
  sctx.fillStyle = bg.base
  sctx.fillRect(0, 0, sw, sh)
  const reach = Math.max(sw, sh)
  bg.blobs.forEach((color, i) => {
    const [x, y, r] = BLOB_SPOTS[i % BLOB_SPOTS.length]!
    const g = sctx.createRadialGradient(x * sw, y * sh, 0, x * sw, y * sh, r * reach)
    g.addColorStop(0, rgba(color, 1))
    g.addColorStop(0.45, rgba(color, 0.7))
    g.addColorStop(1, rgba(color, 0))
    sctx.fillStyle = g
    sctx.fillRect(0, 0, sw, sh)
  })
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, w, h)
  ctx.restore()
  if (bg.scrim) {
    ctx.fillStyle = `rgba(0, 0, 0, ${bg.scrim})`
    ctx.fillRect(0, 0, w, h)
  }
  const pattern = grainPattern(ctx)
  if (pattern) {
    ctx.save()
    ctx.globalAlpha = 0.05
    ctx.globalCompositeOperation = 'overlay'
    ctx.fillStyle = pattern
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }
}

/** Greedy wrap over pre-split tokens; joiner is what goes between tokens on one line */
function wrapTokens(ctx: CanvasRenderingContext2D, tokens: string[], maxWidth: number, joiner: string, breaks?: ReadonlySet<number>) {
  const lines: string[] = []
  let line = ''
  for (const [i, token] of tokens.entries()) {
    if (breaks?.has(i) && line.trim()) {
      lines.push(line.trimEnd())
      line = ''
    }
    const candidate = line ? line + joiner + token : token.trimStart()
    if (line && ctx.measureText(candidate.trimEnd()).width > maxWidth) {
      lines.push(line.trimEnd())
      line = token.trimStart()
    }
    else {
      line = candidate
    }
    // A single token wider than the line (a long Latin run) breaks by character
    while (ctx.measureText(line).width > maxWidth && line.length > 1) {
      let cut = line.length - 1
      while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--
      lines.push(line.slice(0, cut))
      line = line.slice(cut)
    }
  }
  if (line.trim()) lines.push(line.trimEnd())
  return lines
}

interface ArabicToken {
  text: string
  font: string
  width: number
  isEnd: boolean
}

function arabicTokens(ayahs: ShareCardAyah[]) {
  const tokens: { text: string; family: string; isEnd: boolean }[] = []
  for (const ayah of ayahs) {
    if (ayah.glyphs.length) {
      for (const g of ayah.glyphs) tokens.push({ text: g.code, family: qcfFamily(g.page), isEnd: !!g.isEnd })
    }
    else {
      for (const w of ayah.arabicText.split(/\s+/).filter(Boolean)) tokens.push({ text: w, family: ARABIC_FONT, isEnd: /^[\u0660-\u0669\u06DD]+$/.test(w) })
    }
  }
  return tokens
}

function measureArabic(ctx: CanvasRenderingContext2D, tokens: { text: string; family: string; isEnd: boolean }[], px: number): ArabicToken[] {
  return tokens.map(({ text, family, isEnd }) => {
    const font = `${px}px "${family}"`
    ctx.font = font
    return { text, font, isEnd, width: ctx.measureText(text).width }
  })
}

/** Glyph words carry their own font, so lines are laid out word by word from the right */
function wrapArabic(tokens: ArabicToken[], maxWidth: number, gap: number) {
  const lines: { tokens: ArabicToken[]; width: number }[] = []
  let current: ArabicToken[] = []
  let width = 0
  for (const token of tokens) {
    const next = current.length ? width + gap + token.width : token.width
    // Never start a line with an end-of-ayah marker: it stays with the ayah's last word
    const isMarker = token.isEnd
    if (current.length && next > maxWidth && !(isMarker && current.length === 1)) {
      if (isMarker) {
        const last = current.pop()!
        lines.push({ tokens: current, width: width - gap - last.width })
        current = [last, token]
        width = last.width + gap + token.width
        continue
      }
      lines.push({ tokens: current, width })
      current = [token]
      width = token.width
    }
    else {
      current.push(token)
      width = next
    }
  }
  if (current.length) lines.push({ tokens: current, width })
  return lines
}

/** Translation split into the units the card wraps on; line breaks are indexes into this list */
export function thaiTokens(ayahs: ShareCardAyah[]) {
  const many = ayahs.length > 1
  const tokens: string[] = []
  ayahs.forEach((ayah, i) => {
    const text = stripFootnoteMarkers(ayah.translation)
    if (!text) return
    const segs = thaiLineSegments(text)
    if (i > 0 && tokens.length) segs[0] = ` ${segs[0]}`
    tokens.push(...segs)
    if (many) tokens.push(`\u00A0(${ayah.verseNumber})`)
  })
  return tokens
}

export function shareCardReference(content: ShareCardContent) {
  const first = content.ayahs[0]?.verseNumber
  const last = content.ayahs.at(-1)?.verseNumber
  const range = first === last ? `${first}` : `${first}-${last}`
  return `${content.surahNumber}:${range}`
}

/** The brand's eight-point star: two squares, one turned 45° */
function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const half = size / 2 / Math.SQRT2 * 1.08
  ctx.save()
  ctx.translate(cx, cy)
  for (const angle of [0, Math.PI / 4]) {
    ctx.save()
    ctx.rotate(angle)
    ctx.fillRect(-half, -half, half * 2, half * 2)
    ctx.restore()
  }
  ctx.restore()
}

/** Draws the card; returns whether the text had to be clipped at the minimum size */
/** Centres by measuring: iOS Safari has drawn textAlign 'center' Thai from the centre point instead */
function fillCentered(ctx: CanvasRenderingContext2D, line: string, cx: number, y: number) {
  ctx.textAlign = 'left'
  ctx.fillText(line, cx - ctx.measureText(line).width / 2, y)
}

export function renderShareCard(
  canvas: HTMLCanvasElement,
  content: ShareCardContent,
  style: ShareCardStyle,
): { overflow: boolean } {
  const { width: W, height: H } = SHARE_CARD_SIZES[style.format]
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, W, H)
  drawBackground(ctx, W, H, style.background)

  const isStory = style.format === 'story'
  // Text column caps at 1200px so translation lines on wide cards stay a readable length
  const pad = Math.round(Math.max(W * 0.09, (W - 1200) / 2))
  const maxWidth = W - pad * 2
  const text = style.textColor

  ctx.fillStyle = text
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  // Header: brand mark
  const headerY = isStory ? 170 : 96
  const brandPx = 46
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.font = `700 ${brandPx}px ${BRAND_FONT}`
  const boldWidth = ctx.measureText(BRAND_BOLD).width
  ctx.font = `400 ${brandPx}px ${BRAND_FONT}`
  const restWidth = ctx.measureText(BRAND_REST).width
  const starSize = 42
  const starGap = 18
  const groupLeft = (W - (starSize + starGap + boldWidth + restWidth)) / 2
  // Lowercase wordmark: centre on the x-height so the star sits level with the letters
  ctx.font = `700 ${brandPx}px ${BRAND_FONT}`
  const xHeight = ctx.measureText('x').actualBoundingBoxAscent
  const baseline = headerY + xHeight / 2
  ctx.textBaseline = 'alphabetic'
  ctx.globalAlpha = 0.92
  drawStar(ctx, groupLeft + starSize / 2, headerY, starSize)
  ctx.fillText(BRAND_BOLD, groupLeft + starSize + starGap, baseline)
  ctx.font = `400 ${brandPx}px ${BRAND_FONT}`
  ctx.fillText(BRAND_REST, groupLeft + starSize + starGap + boldWidth, baseline)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  // Footer: translation source
  const footerY = H - (isStory ? 170 : 88)
  if (content.sourceName && style.showTranslation) {
    ctx.globalAlpha = 0.62
    ctx.font = `400 26px ${THAI_FONT}`
    const lines = wrapTokens(ctx, thaiLineSegments(content.sourceName), maxWidth, '')
    lines.slice(0, 2).forEach((l, i, arr) => fillCentered(ctx, l, W / 2, footerY - (arr.length - 1 - i) * 38))
  }
  ctx.globalAlpha = 1

  // Body: shrink both blocks together until they fit between header and footer
  const top = headerY + (isStory ? 150 : 100)
  const bottom = footerY - (isStory ? 110 : 70)
  const avail = bottom - top
  const arTokens = style.showArabic ? arabicTokens(content.ayahs) : []
  const thTokens = style.showTranslation ? thaiTokens(content.ayahs) : []

  let arPx = 68 * style.textScale
  let thPx = 40 * style.textScale
  let arLines: { tokens: ArabicToken[]; width: number }[] = []
  let thLines: string[] = []
  let total = 0
  const gapFor = (a: number) => (arTokens.length && thTokens.length ? a * 0.8 : 0)
  // Surah and ayah reference closes the body, at a fixed size
  const refPx = 32
  const refLine = refPx * 1.4
  const numberPx = 26
  const numberLine = numberPx * 1.5
  const refGap = isStory ? 64 : 48
  for (;;) {
    arLines = arTokens.length ? wrapArabic(measureArabic(ctx, arTokens, arPx), maxWidth, arPx * ARABIC_GAP) : []
    ctx.direction = 'ltr'
    ctx.font = `400 ${thPx}px ${THAI_FONT}`
    thLines = thTokens.length ? wrapTokens(ctx, thTokens, maxWidth, '', style.lineBreaks) : []
    total = arLines.length * arPx * ARABIC_LINE + gapFor(arPx) + thLines.length * thPx * THAI_LINE + refGap + refLine + numberLine
    if (total <= avail || (arPx <= MIN_ARABIC_PX && thPx <= MIN_THAI_PX)) break
    arPx = Math.max(MIN_ARABIC_PX, arPx * 0.94)
    thPx = Math.max(MIN_THAI_PX, thPx * 0.94)
  }
  const overflow = total > avail

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top - 20, W, avail + 40)
  ctx.clip()
  let y = top + Math.max(0, (avail - total) / 2)
  ctx.fillStyle = text
  ctx.direction = 'ltr'
  ctx.textAlign = 'right'
  for (const line of arLines) {
    let x = (W + line.width) / 2
    for (const token of line.tokens) {
      ctx.font = token.font
      ctx.fillText(token.text, x, y + (arPx * ARABIC_LINE) / 2)
      x -= token.width + arPx * ARABIC_GAP
    }
    y += arPx * ARABIC_LINE
  }
  ctx.textAlign = 'center'
  y += gapFor(arPx)
  ctx.direction = 'ltr'
  ctx.font = `400 ${thPx}px ${THAI_FONT}`
  ctx.globalAlpha = arLines.length ? 0.9 : 1
  for (const line of thLines) {
    fillCentered(ctx, line, W / 2, y + (thPx * THAI_LINE) / 2)
    y += thPx * THAI_LINE
  }
  y += refGap
  ctx.globalAlpha = 0.72
  ctx.font = `400 ${refPx}px ${THAI_FONT}`
  const meaning = content.surahMeaning ? ` (${content.surahMeaning})` : ''
  fillCentered(ctx, `ซูเราะห์${content.surahName}${meaning}`, W / 2, y + refLine / 2)
  ctx.globalAlpha = 0.6
  ctx.font = `400 ${numberPx}px ${THAI_FONT}`
  fillCentered(ctx, shareCardReference(content), W / 2, y + refLine + numberLine / 2)
  ctx.globalAlpha = 1
  ctx.restore()

  return { overflow }
}
