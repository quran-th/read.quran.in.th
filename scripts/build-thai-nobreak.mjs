/**
 * Builds app/data/thai-nobreak.json: the Thai strings the reader keeps on one line.
 *
 * Browsers break Thai lines with ICU's dictionary, which does not know the Arabic
 * terms the translations transliterate. It cuts them mid-word ("มลา|อิก|ะฮฺ") and
 * often takes the last letter of the word before ("ขอ|งอัลลอฮฺ", "จา|กอิบลีส"), and
 * splits some compounds ("ครบ|ถ้วน"). The reader wraps matches of
 * `(?:left)?(?:terms)|residual` in a no-wrap span (app/utils/thaiNoBreak.ts):
 *
 * - terms: the glossary (thai + variants) plus the curated terms and compounds below
 * - left: words seen losing their final letter to a following term (ของ, จาก, การ)
 * - residual: other words the corpus shows ICU cutting badly (กล่าว → "ล่า|ว")
 *
 * The corpus is every ayah translation and footnote of sources 2, 3 and 4 plus the
 * featured ayahs. Bad breaks are found with Intl.Segmenter, so run this on a Node
 * with full ICU (the default build). Breaks inside a term, before a following vowel
 * or mark, after a leading vowel, around a lone consonant, or that steal a final
 * consonant count as bad.
 *
 *   node scripts/build-thai-nobreak.mjs [--api https://api.quran.in.th] [--cache dir]
 *     [--glossary ../quran-database/glossary/transliteration.csv] [--verbose]
 *
 * --cache keeps the fetched surahs between runs. Prints bad-break counts before and
 * after wrapping; re-run after glossary or translation changes.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = {}
for (let i = 2; i < process.argv.length; i++) {
  const key = process.argv[i].replace(/^--/, '')
  args[key] = process.argv[i + 1]?.startsWith('--') === false ? process.argv[++i] : true
}
const API = args.api ?? 'https://api.quran.in.th'
const GLOSSARY = args.glossary ?? path.resolve(root, '../quran-database/glossary/transliteration.csv')
const CACHE = args.cache
const SOURCES = [2, 3, 4]
const OUT = path.join(root, 'app/data/thai-nobreak.json')

// Spellings the glossary does not carry, and compounds ICU splits (mined from adjacent
// segment pairs that nearly always occur together, then picked by hand)
const CURATED = [
  'ศ็อลลัลลอฮุอะลัยฮิวะซัลลัม', 'อะลัยฮิสสลาม', 'อะลัยฮิสสะลาม', 'อะลัยฮิมุสสลาม', 'อะลัยฮัสสลาม', 'มลาอิกะฮ', 'มะลาอิกะฮ', 'อัลกุรอ่าน', 'บนีอิสรออีล', 'อิสรออีล',
  'อิบาดะฮฺ', 'อิบาดะฮ์', 'อายาต', 'อิมรอน', 'ฟิรเอาน', 'ฮามีม', 'มุอฺมิน', 'มุสลิมีน', 'อิมาม', 'อิบนุ',
  'อัรเราะห์มาน', 'ญะฮันนัม', 'เศาะลาฮฺ', 'ซูเราะห์', 'อายะห์', 'กุฟฟาร', 'ดุนยา',
  'ครบถ้วน', 'แผ่นดิน', 'หลักฐาน', 'บรรดา', 'ฟื้นคืนชีพ', 'ยังชีพ', 'เชิญชวน', 'สู้รบ', 'ยำเกรง', 'เกรงกลัว',
  'ขับไล่', 'วงศ์วาน', 'ลิ้มรส', 'ตัฟซีร', 'ภาคี', 'เคารพ', 'สาปแช่ง', 'แซ่ซ้อง', 'สงคราม', 'อธิบาย', 'นุ่งห่ม',
  'ฉับพลัน', 'เหยียดหยาม', 'ปรากฏ', 'เบื่อหน่าย', 'เพริศแพร้ว', 'ท่องเที่ยว', 'เกรียงไกร', 'เบี่ยงเบน', 'อำนาจ',
  'แซ่ซ้องสดุดี', 'กิ่งก้าน', 'ป้อมปราการ', 'ไกล่เกลี่ย', 'เกียรติ', 'ตรึกตรอง', 'เกลี้ยกล่อม', 'เข็ดหลาบ', 'ปรีชาญาณ', 'กระทำ',
  'ช่วยเหลือ', 'เชื่อฟัง', 'ตักเตือน', 'ชัดแจ้ง', 'ห่างไกล', 'ลูกหลาน', 'สติปัญญา', 'ขัดแย้ง', 'ชั่วช้า',
  'ครอบครอง', 'ใกล้ชิด', 'เย้ยหยัน', 'เยาะเย้ย', 'โต้เถียง', 'ดื้อรั้น', 'หลอกลวง', 'เหมาะสม', 'เผยแพร่',
  'หลากหลาย', 'เท่าเทียม', 'แตกต่าง', 'กว้างขวาง', 'หลีกเลี่ยง', 'หวาดกลัว', 'รีบเร่ง', 'ยอมจำนน', 'เปรียบเทียบ',
  'ต่อต้าน', 'เข้มแข็ง', 'แต่งตั้ง', 'เรียกร้อง', 'เปิดเผย', 'ทรัพย์สมบัติ', 'ซ่อนเร้น', 'เจ็บปวด', 'จงรักภักดี',
  'เที่ยงตรง', 'สัตย์จริง', 'รอดพ้น', 'สักการะ', 'แท้จริง', 'ทั้งหลาย', 'ปวงบ่าว', 'เรื่องราว', 'ทำลายล้าง',
  'สวนสวรรค์', 'สรวงสวรรค์', 'ฟากฟ้า', 'ชั้นฟ้า', 'รูปปั้น', 'แสงสว่าง', 'ดวงอาทิตย์', 'ดวงจันทร์', 'ใหญ่หลวง',
  // Phrases that read as one unit and look stranded when split across lines
  'ชนเหล่านั้นแหละ', 'เหล่านั้นแหละ', 'ชนเหล่านั้น', 'เหล่านั้น', 'เหล่านี้', 'นั่นแหละ', 'นั้นแหละ', 'ทางนำ', 'สมัครสมาชิก', 'ซอร์สโค้ด', 'อาสาสมัคร', 'ฉบับพิมพ์', 'อัล-มุคตะศ็อร', 'ตรวจทาน', 'เปิดอ่าน', 'ภาษาไทย',
]

const THAI = /[ก-๎]/
// Marks and following vowels that can never begin a line
const NO_START = /^(?:[ะ-ฺ]|ๅ|[็-๎])/
// Leading vowels that can never end one
const NO_END = /[เ-ไ]$/
// A consonant directly before อ carrying a vowel mark ends the previous word: ขอ|งอัล
const STOLEN_FINAL = /^[ก-ฮ](?=อ(?:[ะ-ั]|[ิ-ฺ]|็))/
// A consonant silenced by ์ or ฺ is the previous syllable's final
const SILENT_FINAL = /^[ก-ฮ](?:์|ฺ)/
// A consonant with no vowel of its own is never a word: กล่า|ว, ว|ว่า
const LONE = /^[ก-ฮ][่-์]?$/

function glossaryTerms() {
  const terms = []
  for (const line of fs.readFileSync(GLOSSARY, 'utf8').trim().split('\n').slice(1)) {
    const [thai, , , variants = ''] = line.split(',')
    terms.push(thai, ...variants.split('|'))
  }
  return terms
}

async function fetchSurah(source, n) {
  const file = CACHE && path.join(CACHE, `s${source}-${n}.json`)
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
  const verses = []
  // The API refuses pages above 50 verses for the longest surahs
  for (let offset = 0; ; offset += 50) {
    let body
    for (let attempt = 0; attempt < 4 && !body?.data; attempt++) {
      if (attempt) await new Promise(r => setTimeout(r, 1500 * attempt))
      body = await fetch(`${API}/surahs/${n}?sourceId=${source}&limit=50&offset=${offset}`).then(r => r.json()).catch(() => null)
    }
    if (!body?.data) throw new Error(`surah ${n} source ${source} offset ${offset} failed`)
    verses.push(...body.data.verses)
    if (!body.data.pagination?.hasMore) break
  }
  if (file) fs.writeFileSync(file, JSON.stringify(verses))
  return verses
}

async function corpus() {
  if (CACHE) fs.mkdirSync(CACHE, { recursive: true })
  const texts = []
  for (const source of SOURCES) {
    const queue = Array.from({ length: 114 }, (_, i) => i + 1)
    while (queue.length) {
      const batch = await Promise.all(queue.splice(0, 4).map(n => fetchSurah(source, n)))
      for (const verse of batch.flat()) {
        texts.push(verse.translation ?? '')
        for (const fn of verse.footnotes ?? []) texts.push(fn.text)
      }
    }
  }
  const featured = JSON.parse(fs.readFileSync(path.join(root, 'app/data/featured-ayahs.json'), 'utf8'))
  JSON.stringify(featured, (key, value) => {
    if (typeof value === 'string' && THAI.test(value)) texts.push(value)
    return value
  })
  return texts.map(t => t.replace(/\(\*\d+\*\)/g, ' '))
}

const segmenter = new Intl.Segmenter('th', { granularity: 'word' })
const icu = text => Array.from(segmenter.segment(text), s => s.segment)
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const alternation = list => [...new Set(list)].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map(escape).join('|')
const offsets = segments => segments.reduce((acc, s) => (acc.push(acc.at(-1) + s.length), acc), [0])

// Thai-correct segmentation: known terms whole, ICU between them, then spelling repairs
function goodSegments(text, termsRe) {
  const raw = []
  let last = 0
  for (const m of text.matchAll(termsRe)) {
    raw.push(...icu(text.slice(last, m.index)), m[0])
    last = m.index + m[0].length
  }
  raw.push(...icu(text.slice(last)))
  const out = []
  for (const seg of raw) {
    const prev = out.at(-1)
    if (prev === undefined || !THAI.test(prev.at(-1)) || !THAI.test(seg[0])) {
      out.push(seg)
      continue
    }
    if (NO_START.test(seg) || NO_END.test(prev) || LONE.test(seg) || LONE.test(prev)) {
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

// ICU break positions a reader would see as wrong
function badBreaks(text, termsRe) {
  const segs = icu(text)
  const at = offsets(segs)
  const icuSet = new Set(at)
  const terms = [...text.matchAll(termsRe)].map(m => [m.index, m.index + m[0].length])
  const good = new Set(offsets(goodSegments(text, termsRe)))
  const bad = []
  for (let k = 1; k < segs.length; k++) {
    const b = at[k]
    const prev = segs[k - 1]
    const cur = segs[k]
    if (good.has(b) || !THAI.test(text[b - 1]) || !THAI.test(text[b])) continue
    const insideTerm = terms.some(([s, e]) => b > s && b < e)
    // The term's first letter went to the word before: ICU cut one or two letters earlier
    const stolen = terms.some(([s]) => !icuSet.has(s) && (b === s - 1 || b === s - 2) && THAI.test(text[s - 1]))
    const spelling = NO_START.test(cur) || NO_END.test(prev) || LONE.test(cur) || LONE.test(prev)
      || STOLEN_FINAL.test(cur) || SILENT_FINAL.test(cur)
    if (insideTerm || stolen || spelling) bad.push(b)
  }
  return bad
}

const texts = await corpus()
const terms = [...glossaryTerms(), ...CURATED].map(t => t.trim()).filter(t => THAI.test(t))
const termsRe = new RegExp(alternation(terms), 'g')
const termSet = new Set(terms)

const left = new Map()
const residual = new Map()
let before = 0
for (const text of texts) {
  const bad = badBreaks(text, termsRe)
  if (!bad.length) continue
  before += bad.length
  const good = goodSegments(text, termsRe)
  const at = offsets(good)
  for (const b of bad) {
    const k = at.findIndex((end, i) => i > 0 && end > b) - 1
    if (k < 0) continue
    const word = good[k]
    if (termSet.has(word)) continue
    const bucket = termSet.has(good[k + 1]) && b > at[k] ? left : residual
    bucket.set(word, (bucket.get(word) ?? 0) + 1)
  }
}

// Words whose cut was only beside a term need nothing more when they also lead one
for (const word of left.keys()) residual.delete(word)
const data = {
  terms: [...new Set(terms)].sort(),
  left: [...left.keys()].filter(w => w.length > 1).sort(),
  // Seen cut once is mostly an odd spelling; leave it to keep the list small
  residual: [...residual].filter(([w, n]) => w.length > 1 && n > 1).map(([w]) => w).sort(),
}

const termMatchRe = new RegExp(`(?:${alternation(data.left)})?(?:${alternation(data.terms)})`, 'g')
const buildRe = () => new RegExp(`${termMatchRe.source}|${alternation(data.residual)}`, 'g')

// The regex takes the leftmost match, so a residual word starting inside the word before
// a term would steal the term's first letters: drop such words until none do
for (let round = 0; round < 10; round++) {
  const re = buildRe()
  const residualSet = new Set(data.residual)
  const drop = new Set()
  for (const text of texts) {
    const termSpans = [...text.matchAll(termMatchRe)].map(m => [m.index, m.index + m[0].length])
    for (const m of text.matchAll(re)) {
      if (!residualSet.has(m[0])) continue
      const s = m.index
      const e = s + m[0].length
      if (termSpans.some(([ts, te]) => s < te && e > ts && !(s <= ts && e >= te))) drop.add(m[0])
    }
  }
  if (!drop.size) break
  data.residual = data.residual.filter(w => !drop.has(w))
}

const nobreakRe = buildRe()
let after = 0
let spans = 0
const remaining = new Map()
for (const text of texts) {
  const matches = [...text.matchAll(nobreakRe)].map(m => [m.index, m.index + m[0].length])
  spans += matches.length
  for (const b of badBreaks(text, termsRe)) {
    if (matches.some(([s, e]) => b > s && b < e)) continue
    after++
    const ctx = text.slice(Math.max(0, b - 6), b) + '|' + text.slice(b, b + 6)
    remaining.set(ctx, (remaining.get(ctx) ?? 0) + 1)
  }
}

// Longest first, so the runtime can join each list straight into an alternation
const longestFirst = list => [...new Set(list)].sort((a, b) => b.length - a.length || (a < b ? -1 : 1))
const out = { terms: longestFirst(data.terms), left: longestFirst(data.left), residual: longestFirst(data.residual) }
fs.writeFileSync(OUT, `${JSON.stringify(out).replace(/\],"/g, '],\n"')}\n`)
console.log(`${texts.length} texts; ${data.terms.length} terms, ${data.left.length} left, ${data.residual.length} residual; ${fs.statSync(OUT).size} bytes`)
console.log(`bad breaks: ${before} before, ${after} after wrapping; ${(spans / texts.length).toFixed(1)} spans per text`)
if (args.verbose) console.log([...remaining].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, n]) => `${k} ${n}`).join('\n'))
