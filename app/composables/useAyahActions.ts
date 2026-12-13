import { computed, ref } from "vue";
import type { QuranWord } from "~/types/quran";
import { useRecitationStore, DEFAULT_RECITER_ID } from "~/stores/recitationStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { bookmarkColor, bookmarkHex, DEFAULT_BOOKMARK_COLOR, useLibraryStore, type BookmarkColor, type BookmarkIcon } from "~/stores/libraryStore";

export interface AyahFootnote {
  number: number;
  text: string;
}

export interface AyahVerse {
  verseNumber: number;
  content: string;
  translation: string;
  footnotes?: AyahFootnote[];
  isVerified?: boolean;
}

export type TranslationPart = { type: "text" | "footnote"; value: string };

/** Split translation text to render (*N*) footnote markers as superscripts */
export function translationParts(text: string): TranslationPart[] {
  const parts: TranslationPart[] = [];
  if (!text) return parts;
  const regex = /\(\*(\d+)\*\)/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push({ type: "text", value: text.substring(lastIndex, match.index) });
    parts.push({ type: "footnote", value: match[1] ?? "" });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) parts.push({ type: "text", value: text.substring(lastIndex) });
  return parts;
}

/**
 * Stored text for ayah 1 of most surahs is prefixed with the bismillah, which the
 * reader shows as a separate line (and the QCF glyphs omit)
 */
export function stripBismillah(content: string, surahNumber: number, verseNumber: number): string {
  if (verseNumber !== 1 || surahNumber === 1 || surahNumber === 9) return content;
  const words = content.split(" ");
  const firstWord = words[0]?.replace(/[ً-ٰٟۖ-ۭ]/g, "");
  return firstWord === "بسم" && words.length > 4 ? words.slice(4).join(" ") : content;
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** Marks each Arabic line right-to-left so the ornate brackets and number keep their place when pasted into a left-to-right field */
const RLM = "\u200F";

export function toArabicDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]!);
}

export interface AyahTextOptions {
  surahNumber: number;
  surahName?: string;
  sourceName?: string;
  url: string;
  verses: AyahVerse[];
  arabic?: boolean;
  translation?: boolean;
  footnotes?: boolean;
  reference?: boolean;
}

export interface AyahTextParts {
  arabic: string[];
  translation: string[];
  notes: string[];
  reference: string;
  url: string;
  text: string;
}

/**
 * Plain-text form of one or more ayahs, shared by the copy action and the share sheet's text mode.
 * Footnotes restart at 1 in every ayah, so across a range they are renumbered in reading order.
 */
export function ayahTextParts(o: AyahTextOptions): AyahTextParts {
  const { surahNumber: surah, verses } = o;
  const arabic = o.arabic === false
    ? []
    : verses.map((v) => `${RLM}${stripBismillah(v.content, surah, v.verseNumber)} \uFD3F${toArabicDigits(v.verseNumber)}\uFD3E${RLM}`);

  const notes: string[] = [];
  const translated = o.translation === false ? [] : verses.filter((v) => v.translation?.trim());
  const translation = translated.map((v) => {
    const text = v.translation.replace(/\s*\(\*(\d+)\*\)/g, (_, n: string) => {
      const note = o.footnotes ? v.footnotes?.find((f) => f.number === Number(n)) : undefined;
      if (!note) return "";
      notes.push(`[${notes.length + 1}] ${note.text.replace(/<[^>]*>/g, "").trim()}`);
      return `[${notes.length}]`;
    }).replace(/\s{2,}/g, " ").trim();
    // A grouped block carries one explanation for the whole run, so only several translations get numbered
    return translated.length > 1 ? `(${v.verseNumber}) ${text}` : text;
  });

  const firstNumber = verses[0]?.verseNumber;
  const lastNumber = verses[verses.length - 1]?.verseNumber;
  const range = firstNumber === lastNumber ? `${surah}:${firstNumber}` : `${surah}:${firstNumber}–${lastNumber}`;
  const reference = o.reference === false
    ? ""
    : [`${o.surahName ? `ซูเราะห์${o.surahName} ` : ""}${range}`, o.sourceName].filter(Boolean).join(" · ");
  const url = o.reference === false ? "" : o.url;

  const text = [arabic.join("\n"), translation.join("\n"), notes.length ? `------\n${notes.join("\n")}` : "", [reference, url].filter(Boolean).join("\n")]
    .filter(Boolean)
    .join("\n\n");
  return { arabic, translation, notes, reference, url, text };
}

interface AyahActionsOptions {
  /** One ayah, or a run sharing one explanation; actions target the first */
  verses: () => AyahVerse[];
  surahNumber: () => number;
  surahName: () => string | undefined;
  sourceId: () => number | undefined;
  sourceName: () => string | undefined;
  /** Words of the first ayah, for the Mushaf page it sits on */
  words: () => QuranWord[] | undefined;
  pageNumber: () => number | undefined;
  enableRecitation: () => boolean;
}

/** Play, bookmark, copy, share and report for an ayah row or a grouped block */
export function useAyahActions(o: AyahActionsOptions) {
  const recitation = useRecitationStore();
  // Read off the store, not storeToRefs: this runs once per ayah block, and that would build a ref for every store field
  const reportHint = computed({
    get: () => recitation.reportHint,
    set: (on: boolean) => (recitation.reportHint = on),
  });
  const library = useLibraryStore();
  const readerSettings = useReaderSettingsStore();

  const first = computed(() => o.verses()[0]!);

  const isCopied = ref(false);
  const showReportModal = ref(false);
  // Mount the modal on first open — one instance per row adds up in a full surah
  const hasOpenedReport = ref(false);
  const showShareSheet = ref(false);
  const hasOpenedShare = ref(false);

  /** The ayah of this row/group being recited (playing or paused), if any */
  const recitingVerse = computed<number | null>(() => {
    if (!o.enableRecitation() || recitation.status === "idle") return null;
    const key = recitation.activeVerseKey;
    if (!key) return null;
    const [surah, verse] = key.split(":").map(Number);
    if (surah !== o.surahNumber()) return null;
    return o.verses().some((v) => v.verseNumber === verse) ? verse! : null;
  });
  const isReciting = computed(() => recitingVerse.value !== null);
  const isPlaying = computed(() => isReciting.value && recitation.status === "playing");
  const showReportHint = computed(() => reportHint.value && isReciting.value);

  function togglePlay() {
    if (isReciting.value) recitation.userTogglePause();
    else recitation.playVerse(o.surahNumber(), first.value.verseNumber);
  }

  const bookmarkKey = computed(() => `a:${o.surahNumber()}:${first.value.verseNumber}`);
  const isBookmarked = computed(() => library.hasBookmark(bookmarkKey.value));
  // The Mushaf page this ayah sits on, for reading it in the printed layout
  const versePage = computed(() => o.words()?.[0]?.page_number ?? o.pageNumber() ?? 0);

  function toggleBookmark() {
    library.toggleBookmark({
      key: bookmarkKey.value,
      kind: "ayah",
      surah: o.surahNumber(),
      ayah: first.value.verseNumber,
      page: versePage.value,
    });
  }

  // Gated on `ready` like isBookmarked, so the server render and the first client render agree
  const bookmark = computed(() => (library.ready ? library.bookmarks.find((b) => b.key === bookmarkKey.value) : undefined));
  const bookmarkHexColor = computed(() => (bookmark.value ? bookmarkHex(bookmarkColor(bookmark.value)) : undefined));
  const showBookmarkEditor = ref(false);
  const hasOpenedBookmark = ref(false);

  function saveBookmark(style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string }) {
    library.setBookmark({
      key: bookmarkKey.value,
      kind: "ayah",
      surah: o.surahNumber(),
      ayah: first.value.verseNumber,
      page: versePage.value,
    }, style);
  }

  /** As on the Mushaf page: the first tap bookmarks the ayah as a heart, then the editor opens to change it */
  function openBookmark() {
    if (!bookmark.value) saveBookmark({ icon: "heart", color: DEFAULT_BOOKMARK_COLOR });
    hasOpenedBookmark.value = true;
    showBookmarkEditor.value = true;
  }

  function removeBookmark() {
    library.removeBookmark(bookmarkKey.value);
    showBookmarkEditor.value = false;
  }

  /** Clean share link: /2/255, with ?translation= / ?reciter= only when not the default */
  function buildShareUrl() {
    const params = new URLSearchParams();
    const sourceId = o.sourceId();
    // Unknown default (sources not loaded yet) → keep the param rather than risk the wrong translation
    const source = readerSettings.translationSources.find((s) => s.id === sourceId);
    // API sends snake_case `is_default` (the camelCase field in TranslationSource is never populated)
    if (sourceId && !source?.is_default) params.set("translation", String(sourceId));
    if (recitation.reciterId !== DEFAULT_RECITER_ID) params.set("reciter", String(recitation.reciterId));
    const query = params.toString();
    return `${window.location.origin}/${o.surahNumber()}/${first.value.verseNumber}${query ? `?${query}` : ""}`;
  }

  // A group copies every ayah's Arabic, then the shared explanation once
  async function handleCopy(): Promise<boolean> {
    try {
      const { text } = ayahTextParts({
        surahNumber: o.surahNumber(),
        surahName: o.surahName(),
        sourceName: o.sourceName(),
        url: buildShareUrl(),
        verses: o.verses().map((v, i) => ({ ...v, translation: i === 0 ? first.value.translation : "" })),
      });
      await navigator.clipboard.writeText(text);
      isCopied.value = true;
      setTimeout(() => {
        isCopied.value = false;
      }, 2000);
      return true;
    } catch (err) {
      console.error("Failed to copy:", err);
      return false;
    }
  }

  /** On pointerdown, so the sheet's code is on its way before the tap ends */
  function preloadShare() {
    import("~/components/reading/ShareAyahSheet.vue").catch(() => {});
  }

  function handleShare() {
    hasOpenedShare.value = true;
    showShareSheet.value = true;
  }

  function openReport() {
    reportHint.value = false;
    hasOpenedReport.value = true;
    showReportModal.value = true;
  }

  return {
    isCopied,
    showReportModal,
    hasOpenedReport,
    showShareSheet,
    hasOpenedShare,
    reportHint,
    recitingVerse,
    isReciting,
    isPlaying,
    showReportHint,
    togglePlay,
    isBookmarked,
    toggleBookmark,
    bookmark,
    bookmarkHexColor,
    showBookmarkEditor,
    hasOpenedBookmark,
    saveBookmark,
    openBookmark,
    removeBookmark,
    versePage,
    handleCopy,
    handleShare,
    preloadShare,
    openReport,
  };
}
