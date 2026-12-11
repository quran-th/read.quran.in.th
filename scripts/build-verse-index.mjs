// Writes public/data/verse-index.json, the text index behind POST /api/recognize (server/utils/verseMatcher.ts).
// Needs Node 22.18+ or 23.6+ (it imports a .ts file via built-in type stripping; no tsx).
// Usage: node scripts/build-verse-index.mjs [dir with one {surah}.json of verses+words per surah]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalise } from '../server/utils/verseMatcher.ts'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const wordsDir = process.argv[2] ?? join(root, '../data/quran-words')

const ids = []
const counts = []
const words = []
const text = []
for (let surah = 1; surah <= 114; surah++) {
  const verses = JSON.parse(readFileSync(join(wordsDir, `${surah}.json`), 'utf8'))
  verses.sort((a, b) => a.verse_number - b.verse_number)
  for (const verse of verses) {
    const uthmani = verse.words.filter(w => w.char_type_name === 'word').map(w => w.text_uthmani)
    const normalised = normalise(uthmani.join(' '))
    ids.push(surah, verse.verse_number)
    counts.push(normalised.length)
    words.push(...normalised)
    text.push(uthmani.join(' '))
  }
}

// The matcher maps word positions to verses through counts, so a gap or a miscount shifts every later verse
if (counts.length !== 6236) throw new Error(`expected 6236 verses, got ${counts.length}`)
const summed = counts.reduce((a, b) => a + b, 0)
if (summed !== words.length) throw new Error(`verse word counts sum to ${summed}, but there are ${words.length} words`)

const out = join(root, 'public/data/verse-index.json')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify({ ids, counts, words: words.join(' '), text }))
console.log(`${counts.length} verses, ${words.length} words -> ${out}`)
