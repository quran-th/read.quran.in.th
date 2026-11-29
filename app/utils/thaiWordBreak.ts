/**
 * Thai line-break segments for text drawn on a canvas.
 *
 * Intl.Segmenter's Thai dictionary does not know the Arabic terms Thai translations
 * transliterate, so it cuts them mid-word and often takes the last letter of the word
 * before ("ของอัลลอฮฺ" → "ขอ" + "งอัลลอฮฺ"). Known terms are kept whole, and the
 * remaining breaks are checked against Thai spelling.
 */

// Longer spellings first, so a variant never matches inside a longer one
const TERMS = [
  'ศ็อลลัลลอฮุอะลัยฮิวะซัลลัม', 'บนีอิสรออีล', 'อัรเราะห์มาน', 'มะลาอิกะฮฺ', 'มลาอิกะฮฺ', 'มุอ์มินีน', 'มุชริกีน', 'มุนาฟิกีน',
  'อัลกุรอาน', 'อาคิเราะฮฺ', 'กะอฺบะฮฺ', 'มะดีนะฮฺ', 'เราะมะฎอน', 'ชะรีอะฮฺ', 'ญะฮันนัม', 'เศาะลาฮฺ', 'อิบรอฮีม',
  'อัลลอฮฺ', 'อัลลอฮ์', 'อัลลอฮ', 'มุฮัมมัด', 'ญันนะฮฺ', 'ซูเราะฮฺ', 'ซูเราะห์', 'อายะฮฺ', 'อายะห์', 'มักกะฮฺ', 'ฟิรเอาน์',
  'สุลัยมาน', 'มุอ์มิน', 'มุชริก', 'มุนาฟิก', 'ร่อซูล', 'รอซูล', 'ญิบรีล', 'ชัยฏอน', 'อิบลีส', 'มัรยัม', 'ยะฮูดี', 'นะศอรอ',
  'กุฟฟาร', 'กาฟิร', 'ตักวา', 'อีมาน', 'อิสลาม', 'มุสลิม', 'ซะกาต', 'ฮัจญ์', 'ดุนยา', 'ฮะลาล', 'ฮะรอม', 'ดาวูด', 'ยูซุฟ',
  'มูซา', 'อีซา', 'นูห์',
]
const TERMS_RE = new RegExp(TERMS.join('|'), 'g')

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
  return repair(segments)
}
