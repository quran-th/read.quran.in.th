// Bundles the QCF word data for the home page's ayah of the day, so the card renders with no
// request: the per-surah word files are up to ~800 KB each and only a few ayahs are shown.
// Re-run whenever app/data/featured-ayahs.json changes:  node scripts/snapshot-featured-words.mjs
import { readFileSync, writeFileSync } from "node:fs";

const ASSETS = "https://assets.quran.in.th";
const featured = JSON.parse(readFileSync(new URL("../app/data/featured-ayahs.json", import.meta.url), "utf8"));
const KEEP = ["position", "char_type_name", "code_v1", "code_v2", "text_uthmani", "text_qpc_hafs", "text_indopak", "page_number", "line_number"];

const out = {};
for (const { ref, ayahs } of featured) {
  const surah = Number(ref.split(":")[0]);
  const res = await fetch(`${ASSETS}/quran-words/${surah}.json`, { headers: { Origin: "https://read.quran.in.th" } });
  if (!res.ok) throw new Error(`surah ${surah}: HTTP ${res.status}`);
  const verses = await res.json();
  const wanted = new Set(ayahs.map((a) => a.n));
  out[ref] = verses
    .filter((v) => wanted.has(v.verse_number))
    .flatMap((v) => v.words.map((w) => ({ ...Object.fromEntries(KEEP.filter((k) => k in w).map((k) => [k, w[k]])), verse_key: v.verse_key })));
  if (out[ref].length === 0) throw new Error(`${ref}: no words`);
}

writeFileSync(new URL("../app/data/featured-ayah-words.json", import.meta.url), `${JSON.stringify(out)}\n`);
console.log(Object.entries(out).map(([r, w]) => `${r}: ${w.length} words`).join("\n"));
