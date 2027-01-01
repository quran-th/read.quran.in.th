import { quranWordsUrl } from "~/utils/quranWordsUrl";
import { computed, ref, shallowRef, watch } from "vue";
import { storeToRefs } from "pinia";
import type { QuranVerseEntry, QuranWord } from "~/types/quran";
import { useQuranStore, type Footnote, type Verse } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { groupConsecutiveIdentical } from "~/utils/groupTafsir";

export type StudyStatus = "idle" | "pending" | "success" | "error";

export type StudyTab = "tafsir" | "related" | "asbab" | "topics" | "note";

/** Al-Mukhtasar's explanation for an ayah; `from`–`to` is the run of ayahs it covers */
export interface StudyTafsir {
  sourceId: number;
  surah: number;
  from: number;
  to: number;
  text: string;
  footnotes: Footnote[];
}

/** The ayah itself in the reader's chosen translation, shown under the Arabic */
export interface StudyAyah {
  surah: number;
  ayah: number;
  arabic: string;
  translation: StudyTranslation | null;
}

export interface StudyTranslation {
  sourceId: number;
  sourceName: string;
  text: string;
  footnotes: Footnote[];
}

/*
 * The shapes below are what `focus/{surah}.json` (approved on contribute.quran.in.th) will carry.
 * Nothing serves them yet, so the composable returns null for each and the tabs show a pending state.
 */

/** An ayah that explains this one, by the Prophet ﷺ or in a named tafsir */
export interface StudyExplainingAyah {
  key: string;
  basis: "prophetic" | "tafsir";
  reference: string;
}

/** Shared wording only; it never claims the two ayahs explain each other */
export interface StudySimilarAyah {
  key: string;
}

export interface StudyRelated {
  explaining: StudyExplainingAyah[];
  similar: StudySimilarAyah[];
}

/** A grading is only ever quoted from a named scholar */
export interface StudyAsbabGrading {
  scholar: string;
  verdict: string;
  reference: string;
}

export interface StudyAsbabReport {
  textTh: string;
  gradings: [StudyAsbabGrading, ...StudyAsbabGrading[]];
}

/** No reports after review means the "no authentic report" state, credited to the reviewers */
export interface StudyAsbab {
  reports: StudyAsbabReport[];
  reviewedBy: string[];
}

export interface StudyTopics {
  passage: { from: number; to: number; title: string } | null;
  tags: { name: string; path: string }[];
}

export function parseVerseKey(key: string | null | undefined): { surah: number; ayah: number } | null {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(key ?? "");
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  if (surah < 1 || surah > 114 || ayah < 1) return null;
  return { surah, ayah };
}

async function fetchVerses(keys: string[], sourceId: number): Promise<Verse[]> {
  const response = await fetch("/api/verses/by-keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keys, sourceId }),
  });
  const result: { success: boolean; data: { verses: Verse[] } } = await response.json();
  if (!result.success) throw new Error("verses/by-keys failed");
  // Keys past the end of a surah come back as blank rows
  return result.data.verses.filter((v) => v.content);
}

const WINDOW = 8;
const MAX_WINDOW = 64;

/**
 * Al-Mukhtasar repeats one explanation under each ayah it covers. Fetch the ayah with its neighbours
 * and widen the window until the run around it is closed on both sides (or hits the surah's edges).
 */
async function loadTafsir(surah: number, ayah: number, sourceId: number, versesCount?: number) {
  for (let span = WINDOW; ; span *= 2) {
    const lo = Math.max(1, ayah - span);
    const hi = versesCount ? Math.min(versesCount, ayah + span) : ayah + span;
    const keys = Array.from({ length: hi - lo + 1 }, (_, i) => `${surah}:${lo + i}`);
    const verses = await fetchVerses(keys, sourceId);
    const target = verses.find((v) => v.verseNumber === ayah);
    if (!target) return { verse: null, tafsir: null };
    const group = groupConsecutiveIdentical(verses, (v) => v.translation).find((g) => g.includes(target))!;
    const from = group[0]!.verseNumber;
    const to = group[group.length - 1]!.verseNumber;
    const openAtStart = from === lo && lo > 1;
    const openAtEnd = to === hi && (!versesCount || hi < versesCount);
    if ((openAtStart || openAtEnd) && span < MAX_WINDOW) continue;
    const tafsir: StudyTafsir | null = target.translation?.trim()
      ? { sourceId, surah, from, to, text: target.translation, footnotes: target.footnotes ?? [] }
      : null;
    return { verse: target, tafsir };
  }
}

const tafsirCache = new Map<string, Promise<Awaited<ReturnType<typeof loadTafsir>>>>();
const translationCache = new Map<string, Promise<Verse | null>>();

function cached<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let request = cache.get(key);
  if (!request) {
    request = load();
    cache.set(key, request);
    // Failures are retried on the next open rather than remembered
    request.catch(() => cache.delete(key));
  }
  return request;
}

/**
 * Study content for one ayah. Only the Mukhtasar explanation exists today; related ayahs, asbab
 * al-nuzul and topics stay null until approved data is published, so nothing is fetched for them.
 */
export function useStudyContent(verseKey: () => string | null) {
  const readerSettings = useReaderSettingsStore();
  const quranStore = useQuranStore();
  const { mukhtasarSourceId, selectedSourceId, translationSources } = storeToRefs(readerSettings);

  const tafsir = shallowRef<StudyTafsir | null>(null);
  const ayah = shallowRef<StudyAyah | null>(null);
  const status = ref<StudyStatus>("idle");
  let seq = 0;

  // Translation under the Arabic: the reader's source, else the default; hidden when it is Mukhtasar,
  // which the explanation tab already shows in full
  const translationSource = computed(() => {
    const sources = translationSources.value;
    const chosen = sources.find((s) => s.id === selectedSourceId.value) ?? sources.find((s) => s.is_default);
    return chosen && chosen.id !== mukhtasarSourceId.value ? chosen : null;
  });

  async function load() {
    const parsed = parseVerseKey(verseKey());
    const id = ++seq;
    if (!parsed || !import.meta.client) {
      tafsir.value = null;
      ayah.value = null;
      status.value = "idle";
      return;
    }
    if (!translationSources.value.length) await readerSettings.fetchTranslationSources();
    if (!quranStore.surahs.length) await quranStore.fetchSurahs();
    if (id !== seq) return;
    const mukhtasar = mukhtasarSourceId.value;
    if (mukhtasar === undefined) {
      status.value = "error";
      return;
    }
    const { surah, ayah: n } = parsed;
    const versesCount = quranStore.surahs.find((s) => s.id === surah)?.verses_count;
    const source = translationSource.value;
    status.value = "pending";
    try {
      const [result, translated] = await Promise.all([
        cached(tafsirCache, `${mukhtasar}|${surah}:${n}`, () => loadTafsir(surah, n, mukhtasar, versesCount)),
        source
          ? cached(translationCache, `${source.id}|${surah}:${n}`, async () => (await fetchVerses([`${surah}:${n}`], source.id))[0] ?? null)
          : Promise.resolve(null),
      ]);
      if (id !== seq) return;
      tafsir.value = result.tafsir;
      ayah.value = result.verse
        ? {
            surah,
            ayah: n,
            arabic: result.verse.content,
            translation: source && translated?.translation
              ? { sourceId: source.id, sourceName: source.name, text: translated.translation, footnotes: translated.footnotes ?? [] }
              : null,
          }
        : null;
      status.value = result.verse ? "success" : "error";
    } catch {
      if (id !== seq) return;
      status.value = "error";
    }
  }

  watch([verseKey, () => translationSource.value?.id], load, { immediate: true });

  return {
    ayah,
    tafsir,
    related: shallowRef<StudyRelated | null>(null),
    asbab: shallowRef<StudyAsbab | null>(null),
    topics: shallowRef<StudyTopics | null>(null),
    status,
    reload: load,
  };
}

const wordCache = new Map<string, Promise<Map<number, QuranWord[]>>>();

async function loadSurahWords(surah: number, assetsBaseUrl: string) {
  const response = await fetch(quranWordsUrl(assetsBaseUrl, surah));
  if (!response.ok) throw new Error(`No word data for surah ${surah}`);
  const verses: QuranVerseEntry[] = await response.json();
  // verse_key lives on the verse entry; the recitation highlight matches on word.verse_key
  return new Map(verses.map((v) => [v.verse_number, v.words.map((w) => ({ ...w, verse_key: v.verse_key }))]));
}

/**
 * Words for one ayah, for QuranVerseText. Reuses the reader's loaded surah when it matches, otherwise
 * loads the surah's word file into a local cache: quranStore.fetchVerseWords would replace the reader's words.
 */
export function useStudyWords(verseKey: () => string | null) {
  const quranStore = useQuranStore();
  const { fontVersion } = storeToRefs(useFontSettingsStore());
  const { public: { assetsBaseUrl } } = useRuntimeConfig();
  const words = shallowRef<QuranWord[]>([]);
  let seq = 0;

  watch(
    [verseKey, () => quranStore.currentSurah?.id, () => quranStore.verseWords],
    async () => {
      const parsed = parseVerseKey(verseKey());
      const id = ++seq;
      if (!parsed || !import.meta.client) {
        words.value = [];
        return;
      }
      if (quranStore.currentSurah?.id === parsed.surah) {
        const fromReader = quranStore.getWordsForVerse(parsed.ayah);
        if (fromReader.length) {
          words.value = fromReader;
          return;
        }
      }
      try {
        const map = await cached(wordCache, String(parsed.surah), () => loadSurahWords(parsed.surah, assetsBaseUrl as string));
        if (id === seq) words.value = map.get(parsed.ayah) ?? [];
      } catch {
        if (id === seq) words.value = [];
      }
    },
    { immediate: true },
  );

  const { isFontLoaded } = useQcfFont(words, fontVersion);
  return { words, isFontLoaded };
}
