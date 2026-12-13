/**
 * Finds which verse a Whisper transcript is reciting. Self-contained (no Nitro imports) so
 * scripts/build-verse-index.mjs can reuse normalise() to write the index this matcher reads.
 *
 * Both sides are reduced to a consonant skeleton and compared as word 2-/3-grams; hits that line up on
 * the same diagonal of the (transcript position, Quran position) plane are one recitation.
 */

const LETTER_MAP: Record<string, string> = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي', 'ء': '',
}

/**
 * Every alef is dropped: the Uthmani text stores the dagger alef as a combining mark (رددنه) while
 * Whisper spells it out (رددناه), so alef-sensitive word matching loses exact hits.
 */
export function normalise(text: string): string[] {
  const letters = text
    .normalize('NFKC')
    .replace(/[\p{Mn}ـ]/gu, '')
    .replace(/[أإآٱةىؤئء]/g, c => LETTER_MAP[c]!)
    .replace(/[^ء-ي\s]/g, ' ')
  return letters.split(/\s+/).filter(Boolean).map(w => w.replace(/ا/g, '') || w)
}

export interface VerseIndexData {
  /** Flat surah, ayah pairs, one per verse in reading order */
  ids: number[]
  /** Words per verse, same order as ids pairs */
  counts: number[]
  /** All normalised words in reading order, space-separated */
  words: string
  /** Display words per verse, QPC Hafs text (what the UthmanicHafs font renders) */
  hafs: string[][]
  /** Normalised words in each display word, per verse; a few hold two, so this maps match ranges onto them */
  wc: number[][]
}

/** from/to: the matched word range within the verse (0-based, inclusive), in normalised words */
export interface Candidate { verse: number, score: number, from: number, to: number }

const DIAGONAL_SLACK = 3
// 15 s of recitation is well under 80 words; the cap bounds the work a crafted transcript can cause
const MAX_WORDS = 80

export class VerseMatcher {
  readonly data: VerseIndexData
  private readonly stream: string[]
  private readonly verseOf: Uint16Array
  private readonly verseStart: Uint32Array
  private readonly grams: [Map<string, number[]>, Map<string, number[]>] = [new Map(), new Map()]

  constructor(data: VerseIndexData) {
    this.data = data
    this.stream = data.words.split(' ')
    this.verseOf = new Uint16Array(this.stream.length)
    this.verseStart = new Uint32Array(data.counts.length)
    let pos = 0
    data.counts.forEach((count, verse) => {
      this.verseStart[verse] = pos
      for (let k = 0; k < count; k++) this.verseOf[pos++] = verse
    })
    for (const n of [2, 3] as const) {
      const map = this.grams[n - 2]!
      for (let i = 0; i + n <= this.stream.length; i++) {
        const key = this.stream.slice(i, i + n).join(' ')
        const list = map.get(key)
        if (list) list.push(i)
        else map.set(key, [i])
      }
    }
  }

  /** Verse index (into data.ids/text) plus score; best first, one entry per verse */
  match(transcript: string, top = 3): Candidate[] {
    const t = normalise(transcript).slice(0, MAX_WORDS)
    // order is the hit's place in n-gram scan order; it breaks vote ties the way a plain scan would
    const hits: { d: number, p: number, n: number, key: number, weight: number, verse: number, order: number }[] = []
    for (const n of [3, 2] as const) {
      const map = this.grams[n - 2]!
      for (let i = 0; i + n <= t.length; i++) {
        const positions = map.get(t.slice(i, i + n).join(' '))
        if (positions) {
          for (const p of positions) {
            hits.push({ d: p - i, p, n, key: i * 4 + n, weight: n === 3 ? 1 : 0.5, verse: this.verseOf[p]!, order: hits.length })
          }
        }
      }
    }
    if (!hits.length) return []
    hits.sort((a, b) => a.d - b.d || a.order - b.order)

    // Slide a window of diagonals [d0 - slack, d0 + slack] over the hits sorted by diagonal. Each hit
    // enters and leaves once, and lies in at most 2 * slack + 1 windows, so the work is linear in hits.
    const picked = new Map<number, number>()
    const votes = new Map<number, number>()
    let score = 0
    let lo = 0
    let hi = 0
    const scored: { score: number, verse: number, from: number, to: number }[] = []
    for (let k = 0; k < hits.length; k++) {
      const d0 = hits[k]!.d
      if (k > 0 && hits[k - 1]!.d === d0) continue
      while (hi < hits.length && hits[hi]!.d <= d0 + DIAGONAL_SLACK) {
        const h = hits[hi++]!
        const count = picked.get(h.key) ?? 0
        if (!count) score += h.weight
        picked.set(h.key, count + 1)
        votes.set(h.verse, (votes.get(h.verse) ?? 0) + 1)
      }
      while (hits[lo]!.d < d0 - DIAGONAL_SLACK) {
        const h = hits[lo++]!
        const count = picked.get(h.key)!
        if (count === 1) {
          score -= h.weight
          picked.delete(h.key)
        }
        else picked.set(h.key, count - 1)
        const v = votes.get(h.verse)!
        if (v === 1) votes.delete(h.verse)
        else votes.set(h.verse, v - 1)
      }
      // Most votes wins; a tie goes to the verse hit first in scan order
      let verse = -1
      let best = 0
      let first = Infinity
      for (let j = lo; j < hi; j++) {
        const h = hits[j]!
        const c = votes.get(h.verse)!
        if (c > best || (c === best && h.order < first)) {
          best = c
          first = h.order
          verse = h.verse
        }
      }
      // The heard part: the span of this window's hits on the winning verse, clipped to that verse,
      // since a gram that starts on its last word runs into the next one
      const start = this.verseStart[verse]!
      const last = start + this.data.counts[verse]! - 1
      let from = Infinity
      let to = -1
      for (let j = lo; j < hi; j++) {
        const h = hits[j]!
        if (h.verse !== verse) continue
        from = Math.min(from, h.p)
        to = Math.max(to, h.p + h.n - 1)
      }
      scored.push({ score, verse, from: Math.max(from, start) - start, to: Math.min(to, last) - start })
    }
    scored.sort((a, b) => b.score - a.score)

    const out: Candidate[] = []
    const seen = new Set<number>()
    for (const { score, verse, from, to } of scored) {
      if (seen.has(verse)) continue
      seen.add(verse)
      out.push({ verse, score, from, to })
      if (out.length === top) break
    }
    return out
  }
}

/**
 * A lone matching word pair (0.5) is what ordinary Arabic speech scores against common Quran phrases
 * (a hadith, a greeting), so the best candidate needs a 3-gram or two pairs. On the 10–15 s eval clips this
 * drops one true hit out of 121 (turbo); see SHORT_TRANSCRIPT_WORDS for the exception.
 */
export const MIN_SCORE = 1
/** One word pair still counts when it is most of a very short transcript */
const SHORT_TRANSCRIPT_WORDS = 4
/** Weakest score listed as a runner-up once the best candidate is credible */
const PAIR_SCORE = 0.5
export const MIN_WORDS = 2

// Whisper invents subtitle credits and channel pleas over silence or noise
const HALLUCINATIONS = [
  'اشتركوا في القناة',
  'اشترك في القناة',
  'ترجمة نانسي قنقر',
  'المترجم للقناة',
  'موسيقى',
  'شكرا على المشاهدة',
].map(p => ` ${normalise(p).join(' ')} `)

export function isHallucination(transcript: string): boolean {
  const spoken = ` ${normalise(transcript).join(' ')} `
  return HALLUCINATIONS.some(p => spoken.includes(p))
}

/**
 * Character range [start, end) in the display words joined by spaces, covering normalised words from..to.
 * Display words and normalised words are not 1:1 (wordCounts says how many each display word holds).
 */
export function displayRange(display: string[], wordCounts: number[], from: number, to: number): [number, number] | null {
  let word = 0
  let offset = 0
  let start = -1
  for (let k = 0; k < display.length; k++) {
    const len = display[k]!.length
    const next = word + (wordCounts[k] ?? 0)
    if (next > word) {
      if (start < 0 && from < next) start = offset
      if (to < next) return start < 0 ? null : [start, offset + len]
    }
    word = next
    offset += len + 1
  }
  return null
}

/** Up to three verses as surah/ayah/text, best first; empty when the transcript is not credible recitation */
export function findVerses(matcher: VerseMatcher, transcript: string) {
  const words = normalise(transcript).length
  if (words < MIN_WORDS || isHallucination(transcript)) return []
  const found = matcher.match(transcript)
  const [best, next] = found
  if (!best || best.score < PAIR_SCORE) return []
  // Two verses tied at the weakest accepted score are as likely chance as recitation
  if (best.score <= MIN_SCORE && next?.score === best.score) return []
  if (best.score < MIN_SCORE && words > SHORT_TRANSCRIPT_WORDS) return []
  return found
    .filter(c => c.score >= PAIR_SCORE)
    .map(c => ({
      surah: matcher.data.ids[2 * c.verse]!,
      ayah: matcher.data.ids[2 * c.verse + 1]!,
      text: matcher.data.hafs[c.verse]!.join(' '),
      match: displayRange(matcher.data.hafs[c.verse]!, matcher.data.wc[c.verse]!, c.from, c.to),
    }))
}
