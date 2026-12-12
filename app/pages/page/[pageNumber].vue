<script setup lang="ts">
/**
 * Mushaf page — /page/:pageNumber, and the bilingual book (?mode=book&ayah=S:V in the URL while it shows)
 * Full-width layout with a reader header. Wide landscape screens show a two-page
 * spread that is either the Mushaf or the book, as the translation source decides;
 * narrower screens show one Mushaf page, and tapping an ayah opens its card from the bottom.
 */
import { storeToRefs } from "pinia";
import { closeOverlay, feature, screen, trackMode } from "~/composables/useTrack";
import { computed, nextTick, onMounted, onUnmounted, provide, ref, watch } from "vue";
import { useMushafStore } from "~/stores/mushafStore";
import { useQuranStore } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { useHifzStore } from "~/stores/hifzStore";
import { useHifzGuideStore } from "~/stores/hifzGuideStore";
import { useHifzListenStore } from "~/stores/hifzListenStore";
import { useRecitationStore } from "~/stores/recitationStore";
import type { Verse } from "~/stores/quranStore";
import type BookSpread from "~/components/book/BookSpread.vue";
import type { BookLanding, BookPosition } from "~/components/book/BookSpread.vue";
import ReportModal from "~/components/reading/ReportModal.vue";
import { useQcfFont } from "~/composables/useQcfFont";
import { MUSHAF_LOCKED_FONT } from "~/composables/useQuranFont";
import { getQcfFontVersion } from "~/types/quran";
import { juzOfPage } from "~/utils/juz";
import { flipPage } from "~/composables/usePageFlip";
import { usePaneMode, useShortLandscape, useSpreadMode } from "~/composables/useSpreadMode";
import { useFootnotePopover } from "~/composables/useFootnotePopover";
import { hasSeenAnyReaderTour, markReaderTourSeen, orderByScreen, readerTourSteps, unseenTourSteps } from "~/composables/useReaderTour";
import type { ReaderLayout, TourStep } from "~/composables/useReaderTour";

type SpreadMode = "mushaf" | "book";

// Mushaf uses its own full-screen layout; a fixed key keeps the reader mounted across page turns and mode switches
definePageMeta({ layout: false, key: "mushaf-page" });

const route = useRoute();
const router = useRouter();
const mushafStore = useMushafStore();
const quranStore = useQuranStore();
const readerSettings = useReaderSettingsStore();
const recitation = useRecitationStore();
const { currentPage, windowWords } = storeToRefs(mushafStore);
const { showPageTranslation, selectedSourceId } = storeToRefs(readerSettings);

// The Mushaf layer always renders in the locked font, whatever the saved setting
const { isFontLoaded } = useQcfFont(windowWords, computed(() => getQcfFontVersion(MUSHAF_LOCKED_FONT)));

const isUiVisible = ref(true);
let uiTimer: ReturnType<typeof setTimeout> | undefined;

function resetUiTimer() {
  isUiVisible.value = true;
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => {
    isUiVisible.value = false;
  }, 3000);
}

const isSpread = useSpreadMode();
const isTabletWidth = usePaneMode();
const isShortLandscape = useShortLandscape();
// A phone on its side keeps the tablet top bar, but its page reads as on a phone: full width, scrolling
const isPane = computed(() => isTabletWidth.value && !isShortLandscape.value);

// Start on the URL's page so the first paint (SSR included) already names it, not page 1
const initialPage = Math.min(Math.max(parseInt(route.params.pageNumber as string) || 1, 1), mushafStore.totalPages);
mushafStore.currentPage = isSpread.value && initialPage % 2 === 0 ? initialPage - 1 : initialPage;

interface VersePosition { surah: number; verse: number }

function parseVerseKey(key: unknown): VersePosition | null {
  const match = typeof key === "string" ? /^(\d+):(\d+)$/.exec(key) : null;
  if (!match) return null;
  const surah = Number(match[1]);
  const verse = Number(match[2]);
  return surah >= 1 && surah <= 114 && verse >= 1 ? { surah, verse } : null;
}

// The layout follows the translation source: King Fahd with footnotes reads as the bilingual book,
// whose footnotes sit at the foot of each page; the other sources read best beside the Mushaf. The book
// needs the spread, so below it the page stays the Mushaf. No source yet means the store will settle on
// the Mukhtasar, so it starts as the Mushaf rather than flipping once the sources load.
// Memorising needs the Mushaf page, so ท่องจำ turns a book reader to it until the hifz session ends.
const BOOK_SOURCE_ID = 3;
const hifzSession = ref(false);
const mode = computed<SpreadMode>(() => (
  isSpread.value && selectedSourceId.value === BOOK_SOURCE_ID && !hifzSession.value ? "book" : "mushaf"
));

// The shared reading position. Only the visible layer moves it, so switching
// modes back and forth never drifts: the hidden layer just follows along.
const position = ref<VersePosition | null>(parseVerseKey(route.query.ayah));
// Where the Mushaf last stood. The book opens a spread exactly there, rather
// than on the spread around it, so switching layouts starts on the same ayah.
const bookBreak = ref<VersePosition | null>(position.value);
// 1 when the surah's first page was already read on the left of the previous surah's last spread
const bookLeadingPages = ref(0);

// What the book layer is given. While the Mushaf shows, the hidden book stays where it was:
// following every turn would lay out a spread nobody sees in the same frame as the turn,
// which slows each one. It catches up when the reader switches to it.
const bookAt = ref({ position: position.value, break: bookBreak.value, leadingPages: bookLeadingPages.value });
watch([mode, position, bookBreak, bookLeadingPages], () => {
  if (mode.value !== "book" && bookAt.value.position) return;
  bookAt.value = { position: position.value, break: bookBreak.value, leadingPages: bookLeadingPages.value };
});
// Even invisible, the book's thousands of nodes are restyled with every Mushaf turn, which
// nearly triples a turn on older iPads. So it leaves the layout once its fade-out is done
const bookShown = ref(mode.value === "book");
let bookHideTimer: ReturnType<typeof setTimeout> | undefined;
watch(mode, (next) => {
  clearTimeout(bookHideTimer);
  if (next === "book") bookShown.value = true;
  else bookHideTimer = setTimeout(() => (bookShown.value = false), 300);
});

const sheetOpen = ref(false);
const sheetVerseKey = ref<string | undefined>();

function openSheet(verseKey?: string) {
  sheetVerseKey.value = verseKey;
  sheetOpen.value = true;
}

function closeSheet() {
  sheetOpen.value = false;
}

// The ayah card a tap opens where no translation column is beside the page
const cardOpen = ref(false);
const cardKey = ref<string | null>(null);
const cardPage = ref(1);
let cardToken = 0;

function openCard(verseKey: string) {
  cardToken++;
  cardKey.value = verseKey;
  cardPage.value = currentPage.value;
  cardOpen.value = true;
}

function closeCard() {
  cardToken++;
  cardOpen.value = false;
}

function neighbourVerse(at: VersePosition, direction: "prev" | "next"): VersePosition | null {
  const versesIn = (surah: number) => quranStore.surahs.find(s => s.id === surah)?.verses_count;
  if (direction === "next") {
    const count = versesIn(at.surah);
    if (!count) return null;
    if (at.verse < count) return { surah: at.surah, verse: at.verse + 1 };
    return at.surah < 114 ? { surah: at.surah + 1, verse: 1 } : null;
  }
  if (at.verse > 1) return { surah: at.surah, verse: at.verse - 1 };
  const count = at.surah > 1 ? versesIn(at.surah - 1) : undefined;
  return count ? { surah: at.surah - 1, verse: count } : null;
}

// ‹ › run on across surahs; an ayah on another page turns the reader there, and the card stays open
async function stepCard(direction: "prev" | "next") {
  const at = parseVerseKey(cardKey.value);
  const next = at && neighbourVerse(at, direction);
  if (!next) return;
  const key = `${next.surah}:${next.verse}`;
  const token = ++cardToken;
  const page = await mushafStore.getVersePage(key);
  if (token !== cardToken || !page) return;
  if (page !== currentPage.value) mushafStore.loadWindow(page);
  cardKey.value = key;
  cardPage.value = page;
}

// Study layers ship behind runtimeConfig.public.studyMode until their content is approved
const studyEnabled = computed(() => useRuntimeConfig().public.studyMode === true);
// `S:A` of the ayah open in the phone study sheet
const studyKey = useState<string | null>("study-key", () => null);
const studySheetOwnsEntry = useState("study-sheet-owns-entry", () => false);

function openStudy(verseKey: string) {
  closeCard();
  studyKey.value = verseKey;
}

function openPageTranslation(verseKey: string) {
  closeCard();
  openSheet(verseKey);
}

// A portrait tablet opens on the full-width page; the pane is opened per visit, so the spread's saved setting is never touched
const paneTranslation = ref(false);

function handleToggleTranslation() {
  if (isSpread.value) {
    readerSettings.setShowPageTranslation(!showPageTranslation.value);
    if (showPageTranslation.value) feature("page_translation");
  }
  else if (isPane.value) {
    paneTranslation.value = !paneTranslation.value;
    if (paneTranslation.value) feature("page_translation");
  }
}

const translationOn = computed(() => {
  if (isSpread.value) return showPageTranslation.value;
  return isPane.value && paneTranslation.value;
});

const showSettings = ref(false);
const hifzOpen = ref(false);
const hifz = useHifzStore();
const hifzGuide = useHifzGuideStore();
const hifzListen = useHifzListenStore();
// On a phone the pick panel is docked at the bottom; the page shrinks to fit above it so every block stays tappable
const pickPanelHeight = useState("hifz-listen-height", () => 0);
const hifzPages = computed(() => (isSpread.value ? [...mushafStore.spreadPages] : [currentPage.value]));
const indexOpen = ref(false);
// Without the spread there is no room beside the sheet, so the index opens over the page
const indexOverlayOpen = computed(() => !isSpread.value && indexOpen.value);
const showReport = ref(false);
const reportVerse = ref<Verse | null>(null);
const reportSurah = ref(1);
const reportCategories = ref<string[]>([]);
const { footnotePopoverOpen } = useFootnotePopover();
const tourSteps = ref<TourStep[] | null>(null);

watch(showSettings, (open) => {
  if (!open) return closeOverlay();
  feature("settings");
  screen("settings");
});
watch(hifzOpen, (open) => {
  if (open) feature("hifz");
});

function openHifz() {
  hifzSession.value = true;
  hifzOpen.value = true;
}

// The session lasts while the sheet, the colours, a test or the guide is in use
watch(
  () => hifzOpen.value || hifz.isHifzColorEnabled || !!hifz.test || hifzGuide.active,
  (inUse) => {
    if (!inUse) hifzSession.value = false;
  },
);
watch(tourSteps, (steps) => {
  if (steps) feature("tour");
});
const gotoOpen = ref(false);
const gotoMounted = ref(false);
watch(gotoOpen, (open) => {
  if (open) gotoMounted.value = true;
});
const modalOpen = computed(() => showSettings.value || hifzOpen.value || gotoOpen.value || showReport.value || footnotePopoverOpen.value || !!tourSteps.value);

provide("openReport", (verse: Verse, categories: string[] = []) => {
  reportVerse.value = verse;
  reportSurah.value = verse.surahNumber ?? reportSurah.value;
  reportCategories.value = categories;
  showReport.value = true;
});

const firstKey = computed(() => mushafStore.currentPageVerseKeys[0]);
const firstVerse = computed(() => parseVerseKey(firstKey.value));
const headerSurahName = computed(() => {
  const id = firstVerse.value?.surah;
  return id ? quranStore.surahs.find(s => s.id === id)?.name_thai : undefined;
});

watch(firstVerse, (verse) => {
  if (verse && (mode.value === "mushaf" || !position.value)) {
    position.value = verse;
    bookBreak.value = verse;
    bookLeadingPages.value = 0;
  }
}, { immediate: true });

// ── Book layer ──

const bookRef = ref<InstanceType<typeof BookSpread> | null>(null);
const bookPosition = ref<BookPosition | null>(null);
// Mounted ahead of time once the page is idle, so the first switch is already paginated
const bookWarm = ref(mode.value === "book");
watch(mode, (next) => {
  if (next === "book") bookWarm.value = true;
});

const bookSurah = computed(() => {
  const id = bookAt.value.position?.surah;
  const surah = id ? quranStore.surahs.find(s => s.id === id) : undefined;
  return surah
    ? {
        nameArabic: surah.name_arabic,
        nameThai: surah.name_thai,
        revelationPlace: surah.revelation_place,
        versesCount: surah.verses_count,
      }
    : null;
});

const bookNextSurah = computed(() => {
  const id = bookAt.value.position?.surah;
  const surah = id ? quranStore.surahs.find(s => s.id === id + 1) : undefined;
  return surah
    ? {
        surahNumber: surah.id,
        nameArabic: surah.name_arabic,
        nameThai: surah.name_thai,
        revelationPlace: surah.revelation_place,
        versesCount: surah.verses_count,
      }
    : null;
});

function handleBookPosition(next: BookPosition) {
  bookPosition.value = next;
  if (mode.value !== "book") return;
  position.value = { surah: next.surah, verse: next.firstVerse };
  if (next.page && !mushafStore.spreadPages.includes(next.page)) mushafStore.loadWindow(next.page);
}

function handleBookCross(direction: "next" | "prev", landing?: BookLanding) {
  const step = direction === "next" ? (landing?.surahStep ?? 1) : -1;
  const surah = (position.value?.surah ?? 0) + step;
  const target = quranStore.surahs.find(s => s.id === surah);
  if (!target) return;
  bookPosition.value = null;
  bookLeadingPages.value = direction === "next" ? (landing?.leadingPages ?? 0) : 0;
  position.value = { surah, verse: direction === "next" ? (landing?.verse ?? 1) : target.verses_count };
}

async function goToSurah(surah: number) {
  if (mode.value === "book") {
    bookPosition.value = null;
    bookLeadingPages.value = 0;
    position.value = { surah, verse: 1 };
    return;
  }
  await mushafStore.loadWindow(await mushafStore.getSurahStartPage(surah));
  // The spread can open on the previous surah's last verses; the picked surah is the one to read
  await nextTick();
  position.value = { surah, verse: 1 };
}

// The spread keeps its index open beside the sheet while reading on; the overlay forms close on a pick
function pickIndexSurah(surah: number) {
  if (!isSpread.value) indexOpen.value = false;
  goToSurah(surah);
}

function handleIndexKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && indexOpen.value && !modalOpen.value) indexOpen.value = false;
}

watch(mode, trackMode, { immediate: true });

// A link into the open reader (a book bookmark, say) moves it to the ayah; the reader's own URL
// updates already match the position, so they pass through
watch(() => route.query.ayah, (key) => {
  const at = parseVerseKey(key);
  if (!at || (at.surah === position.value?.surah && at.verse === position.value?.verse)) return;
  if (at.surah !== position.value?.surah) bookLeadingPages.value = 0;
  bookPosition.value = null;
  position.value = at;
  bookBreak.value = at;
});

// ── Header ──

const hasPrev = computed(() => {
  if (mode.value === "mushaf") return mushafStore.hasPrevPage;
  const book = bookPosition.value;
  return !!book && (!book.atStart || book.surah > 1);
});

const hasNext = computed(() => {
  if (mode.value === "mushaf") return mushafStore.hasNextPage;
  const book = bookPosition.value;
  return !!book && (!book.atEnd || book.surah < 114);
});

function turn(direction: "next" | "prev") {
  if (mode.value === "book") {
    bookRef.value?.[direction]();
    return;
  }
  const go = () => (direction === "next" ? mushafStore.nextPage() : mushafStore.prevPage());
  if (isSpread.value) flipPage(direction, go);
  else go();
}

function handleEdgeTurn(direction: "next" | "prev") {
  if (modalOpen.value || sheetOpen.value || cardOpen.value || indexOverlayOpen.value) return;
  turn(direction);
}

// Prefetch on page change: iOS only allows audio playback started from a user gesture
watch(
  () => position.value?.surah,
  (surah) => {
    if (!surah) return;
    recitation.loadTimings(surah);
    recitation.loadTranslation(surah);
  },
  { immediate: true },
);

// ── Follow the recitation ──

const { activeVerseKey, status: playStatus } = storeToRefs(recitation);
let followToken = 0;

// Turns to the playing ayah when it leaves the view. A hidden tab is left
// alone; it catches up when it becomes visible, as audio kept playing meanwhile.
async function followRecitation(animate: boolean, evenIfPaused = false) {
  const key = activeVerseKey.value;
  const at = parseVerseKey(key);
  if (!key || !at || (!evenIfPaused && playStatus.value !== "playing") || document.hidden) return;

  if (mode.value === "book") {
    const book = bookPosition.value;
    if (book && book.surah === at.surah && at.verse >= book.firstVerse && at.verse <= book.lastVerse) return;
    if (at.surah !== position.value?.surah) {
      bookPosition.value = null;
      bookLeadingPages.value = 0;
    }
    position.value = at;
    return;
  }

  const token = ++followToken;
  const page = await mushafStore.getVersePage(key);
  const shown = isSpread.value ? mushafStore.spreadPages : [currentPage.value];
  if (token !== followToken || !page || shown.includes(page)) return;
  const go = () => mushafStore.loadWindow(page);
  // Reading on into the next spread turns the leaf; any other jump just lands there
  if (animate && isSpread.value && page === shown[shown.length - 1]! + 1) flipPage("next", go);
  else go();
}

watch(activeVerseKey, () => {
  if (recitation.followAlong) followRecitation(true);
});
// Tapping the player's title turns to the playing ayah, also while paused
watch(useState("recitation-locate", () => 0), () => followRecitation(false, true));
// While audio plays, a layout switch lands on the playing ayah rather than the page's first
watch(mode, () => {
  if (recitation.followAlong) followRecitation(false);
});

function handleVisibilityChange() {
  if (!document.hidden && recitation.followAlong) followRecitation(false);
}

// First to last ayah on the page; a page can run across surahs
const pageLoopRange = computed(() => {
  const keys = mushafStore.currentPageVerseKeys;
  return keys.length ? { start: keys[0]!, end: keys[keys.length - 1]! } : null;
});

// The player bar only lives on the readers and the browse pages; anywhere else the recitation stops
onBeforeRouteLeave((to) => {
  // Disowned first, so clearing the key doesn't step history back mid-navigation
  studySheetOwnsEntry.value = false;
  studyKey.value = null;
  // Ends a guide left mid-way, so the player gets back its saved loop and repeat
  if (hifzGuide.active) hifzGuide.end();
  if (to.meta.bottomNav || to.name === "id-ayah" || to.name === "page-pageNumber") return;
  recitation.stop();
});

// With the colours on, listening starts from the card that picks which blocks to repeat
function handleListen() {
  if (hifz.isHifzColorEnabled && mode.value === "mushaf") {
    hifzListen.start(hifzPages.value);
    return;
  }
  if (!position.value) return;
  recitation.playVerse(position.value.surah, position.value.verse);
}

// ── Reader tour: every step on a first visit, then each release's new steps ──

const layout = computed<ReaderLayout>(() => (isSpread.value ? "spread" : isPane.value ? "pane" : "phone"));
let tourLayout: ReaderLayout = layout.value;
// Media queries read false until mount, so the layout is only known after it
const layoutKnown = ref(false);
let tourTimer: ReturnType<typeof setTimeout> | undefined;
// Every step this layout has, so finishing records its newest version even when only some were shown
let tourAllSteps: TourStep[] = [];
const tourIsUpdate = ref(false);

function layoutTourSteps(forLayout: ReaderLayout) {
  // Same query as the `mouse:` CSS variant that shows the page-edge zones
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  return readerTourSteps(forLayout, translationOn.value, mouse);
}

function startTour(everything = false) {
  tourLayout = layout.value;
  tourAllSteps = layoutTourSteps(tourLayout);
  const steps = everything ? tourAllSteps : unseenTourSteps(tourLayout, tourAllSteps);
  if (steps.length === 0) return;
  tourIsUpdate.value = !everything && hasSeenAnyReaderTour(tourLayout);
  tourSteps.value = orderByScreen(steps);
}

function finishTour() {
  markReaderTourSeen(tourLayout, tourAllSteps);
  tourSteps.value = null;
}

function replayTour() {
  showSettings.value = false;
  nextTick(() => startTour(true));
}

// Waits for a drawn page with nothing else open; a short pause lets the sheet settle
watch(
  [layoutKnown, layout, mode, () => isFontLoaded(currentPage.value), modalOpen, () => sheetOpen.value || cardOpen.value, indexOpen, () => hifzGuide.active],
  ([known, current, currentMode, fontReady, blocked, sheet, index]) => {
    clearTimeout(tourTimer);
    if (!known || currentMode !== "mushaf" || !fontReady || blocked || sheet || index || hifzGuide.active) return;
    if (unseenTourSteps(current, layoutTourSteps(current)).length === 0) return;
    tourTimer = setTimeout(() => startTour(), 800);
  },
);

// Rotating a tablet swaps the controls on screen, so the old steps would point at nothing
watch(layout, () => {
  tourSteps.value = null;
});

// ── URL ──

// In spread mode the store normalises an even page to its odd partner. Book mode
// adds the verse, since a book spread can start partway down a Mushaf page; ?mode
// only describes the view for the library's links, the source decides the layout.
function syncUrl() {
  const { mode: _mode, ayah: _ayah, ...rest } = route.query;
  const query: Record<string, unknown> = { ...rest };
  if (mode.value === "book") {
    query.mode = "book";
    if (position.value) query.ayah = `${position.value.surah}:${position.value.verse}`;
  }
  const page = String(currentPage.value);
  if (
    page !== route.params.pageNumber
    || query.mode !== route.query.mode
    || query.ayah !== route.query.ayah
  ) {
    router.replace({ params: { pageNumber: page }, query: query as Record<string, string> });
  }
}

let idleHandle: number | undefined;

onMounted(() => {
  const pageNum = Math.min(Math.max(parseInt(route.params.pageNumber as string) || 1, 1), mushafStore.totalPages);
  mushafStore.spreadMode = isSpread.value;
  mushafStore.loadWindow(pageNum);
  syncUrl();
  readerSettings.fetchTranslationSources();
  if (quranStore.surahs.length === 0) quranStore.fetchSurahs();

  const warmBook = () => {
    bookWarm.value = true;
  };
  idleHandle = typeof window.requestIdleCallback === "function"
    ? window.requestIdleCallback(warmBook, { timeout: 4000 })
    : setTimeout(warmBook, 2000) as unknown as number;

  layoutKnown.value = true;
  resetUiTimer();
  window.addEventListener("keydown", handleIndexKeydown);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("mousemove", resetUiTimer);
  window.addEventListener("touchstart", resetUiTimer);
  window.addEventListener("scroll", resetUiTimer);
  window.addEventListener("click", resetUiTimer);
});

onUnmounted(() => {
  if (hifzGuide.active) hifzGuide.end();
  clearTimeout(uiTimer);
  clearTimeout(tourTimer);
  clearTimeout(bookHideTimer);
  if (idleHandle !== undefined) {
    if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleHandle);
    else clearTimeout(idleHandle);
  }
  window.removeEventListener("keydown", handleIndexKeydown);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("mousemove", resetUiTimer);
  window.removeEventListener("touchstart", resetUiTimer);
  window.removeEventListener("scroll", resetUiTimer);
  window.removeEventListener("click", resetUiTimer);
});

// Sync route param ↔ store
watch(
  () => route.params.pageNumber,
  (newPage) => {
    if (newPage) {
      const pg = parseInt(newPage as string);
      if (pg !== currentPage.value && pg >= 1 && pg <= mushafStore.totalPages) {
        mushafStore.loadWindow(pg);
        syncUrl();
      }
    }
  },
);

// Update URL when page, verse or mode changes via keyboard/click
watch([currentPage, position, mode], syncUrl);

watch(isPane, () => {
  closeSheet();
  closeCard();
});

watch(isSpread, (spread) => {
  // An open index stays open across a rotation: it moves between the spread's aside and the overlay
  closeSheet();
  closeCard();
  mushafStore.spreadMode = spread;
  mushafStore.loadWindow(currentPage.value);
});

const seoTitle = computed(() => `หน้า ${currentPage.value} - ${mode.value === "book" ? "สองภาษา" : "มุศฮัฟ"} - อัลกุรอานแปลไทย`);

useHead({ htmlAttrs: { class: "reader-page" } });

useSeoMeta({
  title: seoTitle,
  ogTitle: seoTitle,
  description: computed(() => `อ่านอัลกุรอานหน้ามุศฮัฟ ${currentPage.value}`),
  ogDescription: computed(() => `อ่านอัลกุรอานหน้ามุศฮัฟ ${currentPage.value}`),
  robots: 'noindex, nofollow',
});
</script>

<template>
  <!-- On a phone the Mushaf toolbar sits at the bottom, in thumb reach; --reader-nav lifts the floating controls above it
       and --reader-top keeps them below the header. dvh, not vh: Safari's 100vh runs under its own toolbars and hid
       the bottom toolbar on a phone on its side -->
  <div class="flex h-dvh flex-col overflow-hidden bg-paper-surround [--reader-top:64px] phonebar:[--reader-nav:calc(51px_+_max(0px,calc(env(safe-area-inset-bottom)_-_14px)))]">
    <ReadingReaderHeader
      :translation-on="translationOn"
      :page="currentPage"
      :page-end="isSpread ? mushafStore.spreadPages[1] : undefined"
      :surah-name="headerSurahName"
      :juz="juzOfPage(currentPage)"
      :show-translation-toggle="mode === 'mushaf' && (isSpread || isPane)"
      :index-open="indexOpen"
      :hifz-on="hifz.isHifzColorEnabled"
      @toggle-translation="handleToggleTranslation"
      @listen="handleListen"
      @settings="showSettings = true"
      @toggle-index="indexOpen = !indexOpen"
      @hifz="openHifz"
      @goto="gotoOpen = true"
    />

    <MushafReader
      :style="pickPanelHeight ? { paddingBottom: `${pickPanelHeight}px` } : undefined"
      :is-font-loaded="isFontLoaded"
      :ui-visible="isUiVisible"
      :spread="isSpread"
      :pane="isPane"
      :pane-translation="paneTranslation"
      :layer-hidden="mode === 'book'"
      :nav-locked="mode === 'book' || sheetOpen || cardOpen || modalOpen || indexOverlayOpen"
      :index-open="isSpread && indexOpen"
      :can-next="hasNext"
      :can-prev="hasPrev"
      :selected-verse="cardOpen ? cardKey : null"
      @open-translation="openCard"
      @edge-turn="handleEdgeTurn"
    >
      <template #aside>
        <Transition
          enter-active-class="transition delay-150 duration-300 ease-out motion-reduce:transition-none"
          enter-from-class="-translate-x-full opacity-0"
          leave-active-class="transition duration-200 ease-in motion-reduce:transition-none"
          leave-to-class="-translate-x-full opacity-0"
        >
          <ReadingSurahIndex
            v-if="isSpread && indexOpen"
            :current-surah="position?.surah"
            @select="pickIndexSurah"
            @close="indexOpen = false"
          />
        </Transition>
      </template>
      <template #sheet>
        <BookSpread
          v-if="bookWarm && bookAt.position && bookSurah"
          v-show="bookShown"
          ref="bookRef"
          class="transition-[opacity,visibility] duration-300 ease-out motion-reduce:transition-none"
          :class="mode === 'book' ? '' : 'invisible opacity-0'"
          :inert="mode !== 'book' || undefined"
          :surah-number="bookAt.position.surah"
          :source-id="selectedSourceId && selectedSourceId > 0 ? selectedSourceId : undefined"
          :anchor-verse="bookAt.position.verse"
          :break-verse="bookAt.break?.surah === bookAt.position.surah ? bookAt.break.verse : undefined"
          :surah="bookSurah"
          :next-surah="bookNextSurah"
          :leading-pages="bookAt.leadingPages"
          :active="mode === 'book'"
          :nav-locked="modalOpen"
          @position="handleBookPosition"
          @cross="handleBookCross"
        />
      </template>
    </MushafReader>

    <MushafPageTranslationSheet
      :open="sheetOpen"
      :page="currentPage"
      :verse-key="sheetVerseKey"
      @close="closeSheet"
    />

    <MushafSurahIndexOverlay
      :open="indexOverlayOpen"
      :current-surah="position?.surah"
      @select="pickIndexSurah"
      @close="indexOpen = false"
    />
    <MushafHifzSheet :open="hifzOpen" :pages="hifzPages" @close="hifzOpen = false" />
    <ClientOnly>
      <MushafHifzGuidePanel v-if="mode === 'mushaf'" />
      <MushafHifzListenPanel v-if="mode === 'mushaf'" />
    </ClientOnly>

    <LazyGotoGoToSheet
      v-if="gotoMounted"
      v-model:open="gotoOpen"
      :current-surah-id="firstVerse?.surah"
      :current-page="currentPage"
      mode="mushaf"
    />
    <SettingsReaderSettingsModal
      v-model:visible="showSettings"
      :mushaf-font-locked="mode === 'mushaf'"
      :tour-replay="mode === 'mushaf'"
      @replay-tour="replayTour"
    />
    <MushafAyahCard
      :open="cardOpen"
      :verse-key="cardKey"
      :page="cardPage"
      :study-enabled="studyEnabled && !isPane"
      @close="closeCard"
      @step="stepCard"
      @study="openStudy"
      @page-translation="openPageTranslation"
    />
    <LazyStudySheet v-if="studyEnabled" />
    <ReportModal
      v-if="reportVerse"
      v-model:visible="showReport"
      :verse="reportVerse"
      :surah-number="reportSurah"
      :source-id="selectedSourceId"
      :initial-categories="reportCategories"
    />
    <ClientOnly>
      <ReadingRecitationPlayerBar variant="header" :loop-range="pageLoopRange" />
      <ReadingReaderTour v-if="tourSteps" :steps="tourSteps" :is-update="tourIsUpdate" @finish="finishTour" />
    </ClientOnly>
  </div>
</template>
