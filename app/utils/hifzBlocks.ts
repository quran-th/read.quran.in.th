export const HIFZ_COLOR_TOKENS = ['hifz-yellow', 'hifz-green', 'hifz-blue', 'hifz-pink'] as const
export type HifzColorToken = (typeof HIFZ_COLOR_TOKENS)[number]

export interface HifzBlock {
  block_index: number
  color_token: HifzColorToken
  ayah_keys: string[]
  line_range: [number, number]
}

/** The fields the grouping reads; QuranWord and the raw word files both fit */
export interface HifzWordInput {
  char_type_name: string
  line_number: number
  verse_key?: string
}

/**
 * How a page is cut into blocks:
 * - balanced: 3-4 blocks of about 3.75 lines each, cut where blocks come out most even
 * - thirds: 3 blocks per page, each running to the first ayah end at or past the next third
 *   of the page (5 and 10 lines on a full page), coloured yellow, green, blue. This matches
 *   the three-colour Hafazan mushafs page for page (checked on pages 213-214)
 */
export type HifzEngine = 'balanced' | 'thirds'

const THIRDS_COLORS: HifzColorToken[] = ['hifz-yellow', 'hifz-green', 'hifz-blue']

// A Hafazan block is about a quarter of a 15-line page
const TARGET_LINES = 3.75
const MAX_BLOCKS = 4

interface AyahSpan {
  key: string
  surah: number
  start: number
  end: number
  firstLine: number
  lastLine: number
}

/**
 * Splits one Mushaf page into colour blocks of whole ayahs. Lengths are measured
 * in verse lines, a word counting as its share of its line, so an ayah that ends
 * mid-line closes its block mid-line. Each surah on the page is grouped on its own,
 * and within a surah the cuts minimise how far each block strays from TARGET_LINES:
 * a single ayah longer than that simply stays one block.
 */
export function computeHifzBlocks(words: readonly HifzWordInput[], engine: HifzEngine = 'balanced'): HifzBlock[] {
  const verseWords = words.filter(w => w.verse_key && (w.char_type_name === 'word' || w.char_type_name === 'end'))
  if (verseWords.length === 0) return []

  const lineNumbers = [...new Set(verseWords.map(w => w.line_number))].sort((a, b) => a - b)
  const lineIndex = new Map(lineNumbers.map((n, i) => [n, i]))
  const lineSize = new Map<number, number>()
  for (const w of verseWords) lineSize.set(w.line_number, (lineSize.get(w.line_number) ?? 0) + 1)

  const ayahs: AyahSpan[] = []
  const seenInLine = new Map<number, number>()
  for (const w of verseWords) {
    const nth = seenInLine.get(w.line_number) ?? 0
    seenInLine.set(w.line_number, nth + 1)
    const size = lineSize.get(w.line_number)!
    const start = lineIndex.get(w.line_number)! + nth / size
    const end = start + 1 / size
    const last = ayahs[ayahs.length - 1]
    if (last && last.key === w.verse_key) {
      last.end = end
      last.lastLine = w.line_number
    }
    else {
      ayahs.push({
        key: w.verse_key!,
        surah: Number(w.verse_key!.split(':')[0]),
        start,
        end,
        firstLine: w.line_number,
        lastLine: w.line_number,
      })
    }
  }

  const groups: AyahSpan[][] = []
  if (engine === 'thirds') groups.push(...groupThirds(ayahs, lineNumbers.length))
  else for (const segment of splitBySurah(ayahs)) groups.push(...groupSegment(segment))

  const colors = engine === 'thirds' ? THIRDS_COLORS : HIFZ_COLOR_TOKENS
  return groups.map((group, i) => ({
    block_index: i + 1,
    color_token: colors[i % colors.length]!,
    ayah_keys: group.map(a => a.key),
    line_range: [group[0]!.firstLine, group[group.length - 1]!.lastLine],
  }))
}

/** A block closes at the first ayah end reaching the next third of the page, or where a new surah starts */
function groupThirds(ayahs: AyahSpan[], totalLines: number): AyahSpan[][] {
  const groups: AyahSpan[][] = [[]]
  let third = 1
  ayahs.forEach((ayah, i) => {
    groups[groups.length - 1]!.push(ayah)
    const next = ayahs[i + 1]
    if (!next) return
    const reachedThird = third < 3 && ayah.end >= (third * totalLines) / 3 - 1e-9
    if (reachedThird) third++
    if (reachedThird || next.surah !== ayah.surah) groups.push([])
  })
  return groups.filter(g => g.length)
}

function splitBySurah(ayahs: AyahSpan[]): AyahSpan[][] {
  const segments: AyahSpan[][] = []
  for (const ayah of ayahs) {
    const current = segments[segments.length - 1]
    if (current && current[0]!.surah === ayah.surah) current.push(ayah)
    else segments.push([ayah])
  }
  return segments
}

/** Least squared deviation from TARGET_LINES over every way of cutting at ayah ends, in at most MAX_BLOCKS blocks */
function groupSegment(ayahs: AyahSpan[]): AyahSpan[][] {
  const n = ayahs.length
  // cost[k][j]: best cost of the first j ayahs in exactly k blocks
  const cost = Array.from({ length: MAX_BLOCKS + 1 }, () => new Array<number>(n + 1).fill(Infinity))
  const cutFrom = Array.from({ length: MAX_BLOCKS + 1 }, () => new Array<number>(n + 1).fill(0))
  cost[0]![0] = 0
  for (let k = 1; k <= MAX_BLOCKS; k++) {
    for (let j = 1; j <= n; j++) {
      for (let i = k - 1; i < j; i++) {
        const length = ayahs[j - 1]!.end - ayahs[i]!.start
        const c = cost[k - 1]![i]! + (length - TARGET_LINES) ** 2
        if (c < cost[k]![j]!) {
          cost[k]![j] = c
          cutFrom[k]![j] = i
        }
      }
    }
  }
  let blocks = 1
  for (let k = 2; k <= MAX_BLOCKS; k++) if (cost[k]![n]! < cost[blocks]![n]!) blocks = k
  const groups: AyahSpan[][] = []
  for (let k = blocks, j = n; k > 0; j = cutFrom[k]![j]!, k--) groups.unshift(ayahs.slice(cutFrom[k]![j], j))
  return groups
}
