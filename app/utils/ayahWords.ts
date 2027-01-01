import type { QuranVerseEntry, QuranWord } from "~/types/quran";
import { quranWordsUrl } from "~/utils/quranWordsUrl";

const surahFiles = new Map<number, Promise<QuranVerseEntry[]>>();

/** Word records for one ayah from the static per-surah file (the one the reader loads), cached per surah */
export async function fetchAyahWords(assetsBaseUrl: string, surah: number, ayah: number): Promise<QuranWord[]> {
  let pending = surahFiles.get(surah);
  if (!pending) {
    pending = fetch(quranWordsUrl(assetsBaseUrl, surah)).then((r) => {
      if (!r.ok) throw new Error(`No word data for surah ${surah}`);
      return r.json() as Promise<QuranVerseEntry[]>;
    });
    pending.catch(() => surahFiles.delete(surah));
    surahFiles.set(surah, pending);
  }
  const entry = (await pending).find((v) => v.verse_number === ayah);
  if (!entry) return [];
  return entry.words
    .filter((w) => w.char_type_name !== "pause")
    .map((w) => ({ ...w, verse_key: entry.verse_key, verse_number: entry.verse_number }));
}
