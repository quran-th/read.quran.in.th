/**
 * Thai line breaking that keeps transliterated Arabic terms whole.
 *
 * ICU's Thai dictionary, used by both Intl.Segmenter and browser line breaking, does not
 * know the Arabic terms Thai translations transliterate, so it cuts them mid-word and
 * often takes the last letter of the word before ("ของอัลลอฮฺ" → "ขอ" + "งอัลลอฮฺ").
 * app/data/thai-nobreak.json (scripts/build-thai-nobreak.mjs) lists the terms, the words
 * seen losing a letter to them, and other words ICU cuts badly. The reader keeps each
 * match on one line; canvas text keeps it as one segment and checks the remaining
 * breaks against Thai spelling.
 */
import nobreak from '~/data/thai-nobreak.json'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// The lists are longest first, so a shorter spelling never matches inside a longer one
const alternation = (list: string[]) => list.map(escape).join('|')
const TERMS_SOURCE = `(?:${alternation(nobreak.left)})?(?:${alternation(nobreak.terms)})`
const TERMS_RE = new RegExp(TERMS_SOURCE, 'g')
// ๆ repeats the word before it, so it never starts a line, written "xxxๆ" or "xxx ๆ"
const YAMOK = '(?:[ \\u00A0]?\\u0E46)'
// Keeping the previous word's last character with ๆ is enough: the browser never breaks
// inside a dictionary word, so the whole word moves down with it
const YAMOK_TAIL = `[\\u0E01-\\u0E45][\\u0E31\\u0E34-\\u0E3A\\u0E47-\\u0E4E]*${YAMOK}`
// Residual entries can be word fragments, safe to keep unbroken but not to break around
const NOBREAK_RE = new RegExp(`(?:${TERMS_SOURCE}|${alternation(nobreak.residual)})${YAMOK}?|${YAMOK_TAIL}`, 'g')

// Marks and following vowels that can never begin a line
const NO_START = new RegExp('^(?:[\\u0E30-\\u0E3A]|\\u0E45|[\\u0E47-\\u0E4E])')
// Leading vowels that can never end one
const NO_END = new RegExp('[\\u0E40-\\u0E44]$')
// A consonant directly before อ carrying a vowel mark ends the previous word: ขอ|งอัล → ของ|อัล
const STOLEN_FINAL = new RegExp('^[\\u0E01-\\u0E2E](?=\\u0E2D(?:[\\u0E30-\\u0E31]|[\\u0E34-\\u0E3A]|\\u0E47))')
// A consonant silenced by ์ or ฺ is the previous syllable's final
const SILENT_FINAL = new RegExp('^[\\u0E01-\\u0E2E](?:\\u0E4C|\\u0E3A)')
const THAI_END = new RegExp('[\\u0E01-\\u0E4E]$')

let segmenter: Intl.Segmenter | null | undefined
function icuSegments(text: string): string[] {
  if (!text) return []
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null
  }
  if (!segmenter) return text.split(/(\s+)/).filter(Boolean)
  return Array.from(segmenter.segment(text), (s) => s.segment)
}

function repair(segments: string[]) {
  const out: string[] = []
  for (const seg of segments) {
    const prev = out.at(-1)
    if (prev === undefined || !THAI_END.test(prev)) {
      out.push(seg)
      continue
    }
    if (NO_START.test(seg) || NO_END.test(prev)) {
      out[out.length - 1] = prev + seg
      continue
    }
    const moved = seg.match(STOLEN_FINAL)?.[0] ?? seg.match(SILENT_FINAL)?.[0]
    if (moved) {
      out[out.length - 1] = prev + moved
      if (seg.length > moved.length) out.push(seg.slice(moved.length))
      continue
    }
    out.push(seg)
  }
  return out
}

export function thaiLineSegments(text: string): string[] {
  const segments: string[] = []
  let last = 0
  for (const m of text.matchAll(TERMS_RE)) {
    segments.push(...icuSegments(text.slice(last, m.index)), m[0])
    last = m.index + m[0].length
  }
  segments.push(...icuSegments(text.slice(last)))
  return keepYamok(repair(segments))
}

/** Joins ๆ, and a space written before it, onto the word it repeats */
function keepYamok(segments: string[]) {
  const out: string[] = []
  for (const seg of segments) {
    if (seg.startsWith('\u0E46') && out.length) {
      const space = /^\s+$/.test(out.at(-1)!) && out.length > 1 ? out.pop()! : ''
      out[out.length - 1] += space + seg
      continue
    }
    out.push(seg)
  }
  return out
}

export type NoBreakPart = { text: string; keep: boolean }

/** Splits text into runs, marking those a line must not break inside */
export function noBreakParts(text: string): NoBreakPart[] {
  const parts: NoBreakPart[] = []
  let last = 0
  for (const m of text.matchAll(NOBREAK_RE)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), keep: false })
    parts.push({ text: m[0], keep: true })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last), keep: false })
  return parts
}
