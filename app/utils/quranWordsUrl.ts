// Raise when a file in quran-words/ changes: browsers keep these for weeks, as they are served without a cache header
const WORDS_VERSION = 2;

/** The static per-surah word file: glyphs, text, and each word's Mushaf page and line */
export function quranWordsUrl(assetsBaseUrl: string, surah: number): string {
  return `${assetsBaseUrl}/quran-words/${surah}.json?v=${WORDS_VERSION}`;
}
