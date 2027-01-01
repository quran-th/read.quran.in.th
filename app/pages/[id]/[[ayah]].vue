<script setup lang="ts">
import { WIDE_QUERY } from "~/utils/panelWidth";
import { trackMode, feature, screen, closeOverlay } from "~/composables/useTrack";
import { designColors, designFromQuery } from "~/utils/sharePresets";
import { storeToRefs } from "pinia";
import { onMounted, onBeforeUnmount, ref, watch, computed, nextTick, resolveComponent } from "vue";
import { useQuranStore } from "~/stores/quranStore";
import type { Verse, Pagination } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useRecitationStore } from "~/stores/recitationStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { isKnownReciter } from "~/data/reciter-names-th";
import type { TranslationSource } from "~/types/source";
import type { AyahTopic } from "~/composables/useAyahTopics";
import { isIndexedSource } from "#shared/utils/seo";
// TODO: re-enable when QuranToolbar is unhidden
// import QuranToolbar from "~/components/reading/QuranToolbar.vue";

// Clean share URLs: /2 and /2/255. Keyed by surah only so the scroll-driven
// /2/N address updates don't remount the page (and stop recitation).
definePageMeta({
  path: "/:id(\\d+)/:ayah(\\d+)?",
  key: (route) => String(route.params.id),
  // Same surah, different /N (scroll sync, in-page links) must keep position
  scrollToTop: (to, from) => to.params.id !== from.params.id,
  readerHeader: true,
});

interface MushafPage {
  page: number;
  verseFrom: number;
  verseTo: number;
  verseCount: number;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

interface SurahData {
  id: number;
  name_simple: string;
  name_arabic: string;
  name_thai: string;
  name_meaning_thai: string;
  revelation_place: string;
  verses_count: number;
  verses: Verse[];
  pagination: Pagination;
  sourceId: number;
}

const route = useRoute();
const router = useRouter();
const quranStore = useQuranStore();
const fontSettings = useFontSettingsStore();
const readerSettings = useReaderSettingsStore();
const recitation = useRecitationStore();
const NuxtLink = resolveComponent("NuxtLink");
const {
  currentSurah,
  verses,
  pagination,
  error,
  allWords,
  currentSourceId,
} = storeToRefs(quranStore);
const { fontVersion } = storeToRefs(fontSettings);
const { selectedSourceId, translationSources } = storeToRefs(readerSettings);
const {
  activeVerseKey,
  status: recitationStatus,
  chapter: recitationChapter,
  completedChapter,
  reportHint,
} = storeToRefs(recitation);

const currentSourceName = computed(() => {
  const src = translationSources.value.find((s) => s.id === currentSourceId.value);
  return src?.name ?? "";
});

// Initialize QCF font loading
const { isFontLoaded } = useQcfFont(allWords, fontVersion);

// Parse route: /:id/:ayah? plus ?translation=&reciter=&play
const surahId = parseInt(route.params.id as string);
const ayahParam = route.params.ayah ? parseInt(route.params.ayah as string) : null;
const sourceParam = parseInt(route.query.translation as string) || null;

if (surahId < 1 || surahId > 114 || (ayahParam !== null && ayahParam < 1)) {
  throw createError({ statusCode: 404, statusMessage: "Surah not found", fatal: true });
}

// If a translation source was specified in the URL, apply it and persist to cookie
if (sourceParam && sourceParam > 0) {
  readerSettings.setTranslationSource(sourceParam);
}

// SSR-time source used for the initial useAsyncData call. Subsequent
// client-side fetches use `effectiveSourceId` below so the latest
// selection (or source resolved by the API) is always sent.
const validSourceId =
  sourceParam ||
  (selectedSourceId.value && selectedSourceId.value > 0
    ? selectedSourceId.value
    : undefined);

// Always send an explicit sourceId on client nav so response URLs are
// uniquely keyed by source (avoids browser cache collisions across
// sources). Prefers the user selection, falls back to whatever the
// last API response resolved as the active source.
const effectiveSourceId = computed(
  () =>
    (selectedSourceId.value && selectedSourceId.value > 0
      ? selectedSourceId.value
      : undefined) ?? currentSourceId.value,
);

// Fetch Mushaf page mapping for current surah
const apiFetch = useQuranApiFetch();
// Started first and awaited after the verses so it runs alongside them
const ayahTopicsRequest = useAyahTopics(surahId);
const { data: mushafPagesData } = await useAsyncData(
  `surah-${surahId}-mushaf-pages`,
  () => apiFetch<ApiResponse<MushafPage[]>>(`/surahs/${surahId}/mushaf-pages`),
);

// Fetch global surah page mapping for seamless cross-surah navigation
const { data: globalPageMapping } = await useAsyncData<
  Record<string, MushafPage[]>
>(`global-surah-page-mapping`, () =>
  $fetch(
    `${useRuntimeConfig().public.assetsBaseUrl}/quran-pages/surah-page-mapping.json`,
  ),
);

// All surahs for global name resolution (shared with the browse pages under the same key)
const allSurahs = await useSurahs();

const firstPageNumber = mushafPagesData.value?.data?.[0]?.page ?? 1;
const currentPage = ref<number>(firstPageNumber);

// Resolve page from ayah param by finding the Mushaf page containing that verse
function resolvePageForAyah(ayah: number, pages: MushafPage[]): number | null {
  for (const p of pages) {
    if (ayah >= p.verseFrom && ayah <= p.verseTo) return p.page;
  }
  return null;
}

if (ayahParam && mushafPagesData.value?.data?.length) {
  const resolved = resolvePageForAyah(ayahParam, mushafPagesData.value.data);
  if (!resolved) {
    throw createError({ statusCode: 404, statusMessage: "Ayah not found", fatal: true });
  }
  currentPage.value = resolved;
}

// Book mode lives on the Mushaf page; links from before the move follow it there
if (route.query.mode === "book") {
  await navigateTo(
    { path: `/page/${currentPage.value}`, query: { mode: "book", ayah: `${surahId}:${ayahParam || 1}` } },
    { replace: true, redirectCode: 301 },
  );
}

// Get current page info - use mushafPagesData directly for SSR compatibility
const currentPageInfo = computed(() => {
  const pages = mushafPagesData.value?.data;
  if (!pages || !pages.length) return null;
  return pages.find((p) => p.page === currentPage.value) || pages[0];
});

// SSR: Fetch verses for current Mushaf page
const pageInfo = currentPageInfo.value;
const offset = pageInfo ? pageInfo.verseFrom - 1 : 0;
const limit = pageInfo ? pageInfo.verseTo - pageInfo.verseFrom + 1 : 50;

const { data: ssrData, status: fetchStatus } = await useAsyncData(
  `surah-${surahId}-page-${currentPage.value}-source-${validSourceId ?? 'default'}`,
  () => {
    const params = new URLSearchParams({
      offset: offset.toString(),
      limit: limit.toString(),
    });
    if (validSourceId) {
      params.set("sourceId", validSourceId.toString());
    }
    return apiFetch<ApiResponse<SurahData>>(
      `/surahs/${surahId}?${params.toString()}`,
    );
  },
);

const { data: ayahTopics } = await ayahTopicsRequest;

// Don't let ISR cache an API outage as a 200 error page
if (import.meta.server && (!ssrData.value?.success || !mushafPagesData.value?.data?.length)) {
  throw createError({ statusCode: 503, statusMessage: "Service unavailable", fatal: true });
}

// Hydrate store and pages
if (ssrData.value && ssrData.value.success) {
  const data = ssrData.value.data;
  currentSurah.value = {
    id: data.id,
    name_simple: data.name_simple,
    name_arabic: data.name_arabic,
    name_thai: data.name_thai,
    name_meaning_thai: data.name_meaning_thai,
    englishName: data.name_simple,
    englishNameTranslation: data.name_thai,
    revelation_place: data.revelation_place,
    verses_count: data.verses_count,
  };
  verses.value = data.verses;
  pagination.value = data.pagination;
  currentSourceId.value = data.sourceId;
}

// The surah card sits at the top under the mode toggle, so the surah's start is the page top
function scrollToSurahHeader() {
  nextTick(() => window.scrollTo({ top: 0, behavior: "smooth" }));
}

const settingsOpen = ref(false);
const settingsMounted = ref(false);
watch(settingsOpen, (open) => {
  if (!open) return closeOverlay();
  settingsMounted.value = true;
  feature("settings");
  screen("settings");
});

// Contents: a drawer on phones and tablets, the rail's overlay on medium desktops, a column on wide ones
const contentsOpen = ref(false);
const contentsSection = ref<"surahs" | "pages" | "bookmarks">("surahs");
// Bumped on every rail click, so a section asked for again still acts while the panel is open
const contentsRequest = ref(0);
function openContents(section: "surahs" | "pages" | "bookmarks" = "surahs") {
  contentsSection.value = section;
  contentsRequest.value++;
  contentsOpen.value = true;
}

const COLUMN_KEY = "reader:contents-hidden";
const columnHidden = ref(false);
const isWide = ref(false);
let wideQuery: MediaQueryList | null = null;
const syncWide = () => { isWide.value = !!wideQuery?.matches; };
onMounted(() => {
  columnHidden.value = localStorage.getItem(COLUMN_KEY) === "1";
  wideQuery = window.matchMedia(WIDE_QUERY);
  wideQuery.addEventListener("change", syncWide);
  syncWide();
});
onBeforeUnmount(() => wideQuery?.removeEventListener("change", syncWide));

/** The star and surah name in the header show and hide the contents, in whichever form this width has */
function toggleContents() {
  if (isWide.value) {
    columnHidden.value = !columnHidden.value;
    localStorage.setItem(COLUMN_KEY, columnHidden.value ? "1" : "0");
  } else if (contentsOpen.value) contentsOpen.value = false;
  else openContents();
}

// `S:A` of the ayah open for study: the side panel from tablet up, the bottom sheet on phones
const studyKey = useState<string | null>("study-key", () => null);
// The phone study sheet's history entry; teardown disowns it so closing the sheet doesn't step back mid-navigation
const studySheetOwnsEntry = useState("study-sheet-owns-entry", () => false);

// Shared with the player bar, which owns the player settings sheet
const playerSettingsOpen = useState("player-settings-open", () => false);
function openPlayerSettings() {
  settingsOpen.value = false;
  playerSettingsOpen.value = true;
}

// The last ayahs and the page links must scroll clear of the player bar and any card above it
const { total: bottomStack } = useBottomStack();
const contentPadding = computed(() => (bottomStack.value ? { paddingBottom: `max(7rem, ${bottomStack.value + 16}px)` } : undefined));

// Reader-mode Arabic scale: fontScale=3 is baseline (1.0), ±12% per step
const readerScale = computed(() => 1 + (fontSettings.fontScale - 3) * 0.12);

// Canonical URL of a Mushaf page within a surah: /2 for the surah's first
// page, otherwise /2/{first ayah on the page} (e.g. page 42 → /2/253)
function surahPagePath(sId: number, page: MushafPage): string {
  return page.verseFrom === 1 ? `/${sId}` : `/${sId}/${page.verseFrom}`;
}

// A path, not params: the router fills a missing ayah param in from the current address
const ayahPath = (ayah: number) => (ayah === 1 ? `/${surahId}` : `/${surahId}/${ayah}`);

// ─── Infinite scroll ─────────────────────────────────────────────────────────
// Verses load one Mushaf page at a time so request URLs (offset/limit) match the
// server-rendered /N/{first ayah} pages — shared cache keys across readers. Each
// page stays a crawlable SSR URL; the load triggers are real <a href> links.

const mushafPageList = computed(() => mushafPagesData.value?.data ?? []);
const initialPageIndex = Math.max(
  0,
  mushafPageList.value.findIndex((p) => p.page === currentPage.value),
);
const firstLoadedIndex = ref(initialPageIndex);
const lastLoadedIndex = ref(initialPageIndex);
const isLoadingNext = ref(false);
const isLoadingPrev = ref(false);

const prevUnloadedPage = computed(
  () => mushafPageList.value[firstLoadedIndex.value - 1] ?? null,
);
const nextUnloadedPage = computed(
  () => mushafPageList.value[lastLoadedIndex.value + 1] ?? null,
);
const lastLoadedPage = computed(
  () => mushafPageList.value[lastLoadedIndex.value] ?? null,
);


const nextSurah = computed(() =>
  allSurahs.value.find((s) => s.id === surahId + 1) ?? null,
);

// Async loads write the shared verse list; any result whose generation is
// stale (source switched, jumped to another page, or the page is being left
// for another surah) is dropped instead of written
let loadGeneration = 0;
let isTornDown = false;
// Generation of the in-flight translation reload, if any (a superseded reload must not leave load-more blocked)
let reloadingGeneration: number | null = null;

function isCurrent(generation: number) {
  return generation === loadGeneration && !isTornDown;
}

async function fetchPageVerses(
  page: MushafPage,
): Promise<{ verses: Verse[]; sourceId: number } | null> {
  const params = new URLSearchParams({
    offset: String(page.verseFrom - 1),
    limit: String(page.verseTo - page.verseFrom + 1),
  });
  if (effectiveSourceId.value) {
    params.set("sourceId", String(effectiveSourceId.value));
  }
  try {
    const res = await apiFetch<ApiResponse<SurahData>>(
      `/surahs/${surahId}?${params.toString()}`,
    );
    if (!res.success) return null;
    return { verses: res.data.verses, sourceId: res.data.sourceId };
  } catch (e) {
    console.error("Failed to load verses:", e);
    return null;
  }
}

async function loadNextPage(): Promise<boolean> {
  const page = nextUnloadedPage.value;
  if (!page || isLoadingNext.value || reloadingGeneration === loadGeneration || isTornDown) return false;
  const generation = loadGeneration;
  isLoadingNext.value = true;
  const result = await fetchPageVerses(page);
  isLoadingNext.value = false;
  if (!result || !isCurrent(generation) || nextUnloadedPage.value !== page) return false;
  currentSourceId.value = result.sourceId;
  verses.value = [...verses.value, ...result.verses];
  lastLoadedIndex.value += 1;
  await nextTick();
  loadMoreIfSentinelVisible();
  return true;
}

async function loadPrevPage() {
  const page = prevUnloadedPage.value;
  if (!page || isLoadingPrev.value || reloadingGeneration === loadGeneration || isTornDown) return;
  const generation = loadGeneration;
  isLoadingPrev.value = true;
  const result = await fetchPageVerses(page);
  isLoadingPrev.value = false;
  if (!result || !isCurrent(generation) || prevUnloadedPage.value !== page) return;
  currentSourceId.value = result.sourceId;

  const anchor = document.getElementById(`ayah-${verses.value[0]?.verseNumber}`);
  const anchorTop = anchor?.getBoundingClientRect().top ?? 0;
  verses.value = [...result.verses, ...verses.value];
  firstLoadedIndex.value -= 1;
  await nextTick();
  // Keep the reader in place; a no-op where the browser's scroll anchoring
  // already did it, and the fix for browsers without it (Safari)
  if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - anchorTop);
}

const nextSentinel = ref<HTMLElement | null>(null);
const SENTINEL_PRELOAD_PX = 1200;
let sentinelObserver: IntersectionObserver | null = null;

function loadMoreIfSentinelVisible() {
  const el = nextSentinel.value;
  if (el && el.getBoundingClientRect().top < window.innerHeight + SENTINEL_PRELOAD_PX) {
    loadNextPage();
  }
}

watch(nextSentinel, (el, oldEl) => {
  if (oldEl) sentinelObserver?.unobserve(oldEl);
  if (el) sentinelObserver?.observe(el);
});

// Track the first ayah under the header: drives the Mushaf page shown in the
// header/canonical, and is mirrored into the address bar as /2/N once
// scrolling settles (debounced — Safari throttles rapid history updates)
const URL_SYNC_DELAY_MS = 400;
let scrollRaf = 0;
let urlSyncTimer: ReturnType<typeof setTimeout> | null = null;
let lastSyncedAyah: number | null = ayahParam ?? 1;
// While the page settles after load, the URL sync must not rewrite a shared /2/255
const INITIAL_SCROLL_SETTLE_MS = 4000;
let urlSyncPausedUntil = 0;
let disposePin: (() => void) | null = null;

/**
 * Keep a linked ayah at the top while content above it settles (word glyphs
 * and QCF fonts load after hydration and change row heights). Released on
 * the reader's first scroll input or after the settle window. Explicit
 * re-alignment because Safari has no CSS scroll anchoring.
 */
function pinToAyah(ayah: number): () => void {
  const align = () => {
    // A topic heading opening at this ayah lands with it rather than just above the fold
    const el = document.querySelector(`[data-ayah-heading="${ayah}"]`) ?? document.getElementById(`ayah-${ayah}`);
    if (!el) return;
    const drift = el.getBoundingClientRect().top - 72;
    if (Math.abs(drift) > 2) window.scrollBy(0, drift);
  };
  const resizeObserver = new ResizeObserver(align);
  const container = document.querySelector("main");
  if (container) resizeObserver.observe(container);
  align();

  const inputEvents = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  const release = () => {
    resizeObserver.disconnect();
    clearTimeout(releaseTimer);
    inputEvents.forEach((e) => window.removeEventListener(e, release));
    urlSyncPausedUntil = Date.now();
  };
  const releaseTimer = setTimeout(release, INITIAL_SCROLL_SETTLE_MS);
  inputEvents.forEach((e) => window.addEventListener(e, release, { passive: true }));
  return release;
}

function firstVisibleAyah(): number | null {
  const rows = document.querySelectorAll<HTMLElement>("[id^=ayah-]");
  for (const row of rows) {
    if (row.getBoundingClientRect().bottom > 120) {
      return Number(row.id.slice("ayah-".length));
    }
  }
  return null;
}

/** The last ayah whose row starts on screen below the top bar: the reader's place for the contents' topic highlight */
const lastVisibleAyah = ref<number | null>(null);
function findLastVisibleAyah(): number | null {
  let last: number | null = null;
  for (const row of document.querySelectorAll<HTMLElement>("[id^=ayah-]")) {
    const top = row.getBoundingClientRect().top;
    if (top >= window.innerHeight) break;
    if (top >= 64) last = Number(row.id.slice("ayah-".length));
  }
  // One ayah taller than the screen starts above it
  return last ?? firstVisibleAyah();
}

/** The ayah at the top of the screen: the phone's topic lines mark its topic */
const topAyah = ref<number | null>(ayahParam);
const isPhone = usePhoneWidth();
// With one or two topics there is nowhere to jump that a swipe does not reach
const MIN_TOPICS_FOR_LINES = 3;

function updateVisiblePage() {
  scrollRaf = 0;
  lastVisibleAyah.value = findLastVisibleAyah();
  const ayah = firstVisibleAyah();
  if (!ayah) return;
  topAyah.value = ayah;
  const page = resolvePageForAyah(ayah, mushafPageList.value);
  if (page && page !== currentPage.value) currentPage.value = page;
}

/**
 * Keep the current /N/{ayah} while that ayah is still in the upper half of the
 * view — or anywhere in view once scrolled to the bottom, where late ayahs
 * (e.g. /2/286) can never reach the top. Avoids rewriting shared links.
 */
function isSyncedAyahStillInView(): boolean {
  const el = lastSyncedAyah ? document.getElementById(`ayah-${lastSyncedAyah}`) : null;
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  if (rect.bottom <= 120 || rect.top >= window.innerHeight) return false;
  const atBottom =
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  return atBottom || rect.top < window.innerHeight / 2;
}

function syncUrlToVisibleAyah() {
  urlSyncTimer = null;
  const pausedFor = urlSyncPausedUntil - Date.now();
  if (pausedFor > 0) {
    urlSyncTimer = setTimeout(syncUrlToVisibleAyah, pausedFor);
    return;
  }
  // Old page instance still mounted while the next surah loads
  if (isTornDown || router.currentRoute.value.params.id !== String(surahId)) return;
  if (isSyncedAyahStillInView()) return;
  const ayah = firstVisibleAyah();
  if (!ayah || ayah === lastSyncedAyah) return;
  lastSyncedAyah = ayah;
  router.replace({
    path: ayahPath(ayah),
    query: { ...route.query, play: undefined },
  });
}

function onScroll() {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(updateVisiblePage);
  if (urlSyncTimer) clearTimeout(urlSyncTimer);
  urlSyncTimer = setTimeout(syncUrlToVisibleAyah, URL_SYNC_DELAY_MS);
}

// Runs as soon as navigation to another surah/route starts: the old instance
// stays mounted (and reactive) until the next page resolves in <Suspense>
function teardown(keepChapter?: number) {
  if (isTornDown) return;
  isTornDown = true;
  studySheetOwnsEntry.value = false;
  studyKey.value = null;
  // The surah being navigated to may already be playing: the store moves on by itself on a locked screen
  if (recitation.chapter !== keepChapter) recitation.stop();
  // Only the timer: the card keeps its spinner while the next surah resolves
  if (autoNextTimer) clearInterval(autoNextTimer);
  disposePin?.();
  sentinelObserver?.disconnect();
  window.removeEventListener("scroll", onScroll);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("wheel", cancelSettle);
  window.removeEventListener("touchstart", cancelSettle);
  cancelSettle();
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  if (urlSyncTimer) clearTimeout(urlSyncTimer);
}

onBeforeRouteUpdate((to) => {
  if (to.params.id !== String(surahId)) teardown(Number(to.params.id));
});
// Browse pages carry the mini player and the Mushaf reader its own bar, so recitation keeps going there;
// anywhere else has no player to pause it from
onBeforeRouteLeave((to) =>
  teardown(to.meta.bottomNav || to.path.startsWith("/page/") ? (recitation.chapter ?? undefined) : undefined),
);
onBeforeUnmount(() => teardown());

onMounted(async () => {
  trackMode("verse");
  sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) loadNextPage();
    },
    { rootMargin: `0px 0px ${SENTINEL_PRELOAD_PX}px 0px` },
  );
  if (nextSentinel.value) sentinelObserver.observe(nextSentinel.value);
  window.addEventListener("scroll", onScroll, { passive: true });
  lastVisibleAyah.value = findLastVisibleAyah();
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("wheel", cancelSettle, { passive: true });
  window.addEventListener("touchstart", cancelSettle, { passive: true });

  urlSyncPausedUntil = Date.now() + INITIAL_SCROLL_SETTLE_MS;

  // Load word data
  quranStore.fetchVerseWords(surahId);

  // ?reciter= must apply before the prefetch below. Client-only: the setter
  // writes a cookie, which must not end up in an ISR-cached response.
  const reciterParam = Number(route.query.reciter);
  if (isKnownReciter(reciterParam)) recitation.setReciter(reciterParam);
  // Prefetch so the play click can call audio.play() synchronously (iOS autoplay)
  recitation.loadTimings(surahId);
  recitation.loadTranslation(surahId);

  // ?play starts recitation from the linked ayah. Browsers usually block
  // autoplay without a tap; the player bar then offers "แตะเพื่อเริ่มฟัง".
  if (route.query.play !== undefined) {
    router.replace({ query: { ...route.query, play: undefined } });
    recitation.playVerse(surahId, ayahParam ?? verses.value[0]?.verseNumber ?? 1);
  }

  await readerSettings.fetchTranslationSources();

  if (isTornDown) return;
  // Scroll to the linked ayah (/2/255)
  if (ayahParam) {
    nextTick(() => {
      if (!isTornDown) disposePin = pinToAyah(ayahParam);
    });
  } else {
    scrollToSurahHeader();
  }
});

// External /2/N navigation within this surah (back/forward, in-app links).
// Our own scroll-driven URL sync is ignored via lastSyncedAyah.
/** Loads the Mushaf page holding `ayah` if needed; false when it is gone or superseded. */
async function followRouteAyahData(ayah: number): Promise<boolean> {
  const index = mushafPageList.value.findIndex(
    (p) => ayah >= p.verseFrom && ayah <= p.verseTo,
  );
  if (index === -1) {
    showError({ statusCode: 404, statusMessage: "Ayah not found" });
    return false;
  }
  if (index < firstLoadedIndex.value || index > lastLoadedIndex.value) {
    const generation = ++loadGeneration;
    const result = await fetchPageVerses(mushafPageList.value[index]!);
    if (!result || !isCurrent(generation)) return false;
    currentSourceId.value = result.sourceId;
    verses.value = result.verses;
    firstLoadedIndex.value = index;
    lastLoadedIndex.value = index;
  }
  currentPage.value = mushafPageList.value[index]!.page;
  return true;
}

// A jump (go-to, Back) lands like a shared link: pinned while the rows settle, with the URL sync paused
// so the reflow can't rewrite /2/255 into /2/254
async function followRouteAyah(newAyah: unknown) {
  if (isTornDown) return;
  const ayah = parseInt(newAyah as string) || 1;
  if (ayah === lastSyncedAyah) return;
  lastSyncedAyah = ayah;
  disposePin?.();
  urlSyncPausedUntil = Date.now() + INITIAL_SCROLL_SETTLE_MS;
  if (!(await followRouteAyahData(ayah)) || isTornDown) return;
  await nextTick();
  if (ayah === 1) {
    window.scrollTo({ top: 0 });
    urlSyncPausedUntil = Date.now();
  } else {
    disposePin = pinToAyah(ayah);
  }
}

watch(() => route.params.ayah, followRouteAyah);

/** From the topic lines. The address trails a fast scroll, so it may still name the ayah being asked for */
function jumpToAyah(ayah: number, replace = false) {
  if (urlSyncTimer) clearTimeout(urlSyncTimer);
  lastSyncedAyah = null;
  if ((Number(route.params.ayah) || 1) === ayah) return followRouteAyah(ayah);
  router[replace ? "replace" : "push"]({
    path: ayahPath(ayah),
    query: { ...route.query, play: undefined },
  });
}

// Recitation: keep one Mushaf page loaded ahead of the reciter
const isRecitingThisSurah = computed(
  () => recitationStatus.value !== "idle" && recitationChapter.value === surahId,
);

function scrollToActiveVerse(force = false, behavior: ScrollBehavior = "smooth") {
  nextTick(() => {
    const verse = activeVerseKey.value?.split(":")[1];
    const el = verse ? document.getElementById(`ayah-${verse}`) : null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Only scroll when the verse has drifted out of the comfortable reading zone
    if (force || rect.top < 72 || rect.top > window.innerHeight * 0.6) {
      window.scrollTo({ top: rect.top + window.scrollY - 88, behavior });
    }
  });
}

// Bring the playing ayah's report flag into view for the hint
watch(reportHint, (on) => {
  if (on && isRecitingThisSurah.value) scrollToActiveVerse(true);
});

let settleTimers: ReturnType<typeof setTimeout>[] = [];

function cancelSettle() {
  for (const timer of settleTimers) clearTimeout(timer);
  settleTimers = [];
}

// Rows that just loaded shrink as their Arabic fonts arrive, which would carry a
// smooth scroll past the ayah, so a jump lands at once and is re-aimed as the
// page settles, unless the reader scrolls meanwhile
function landOnActiveVerse() {
  cancelSettle();
  for (const ms of [0, 300, 800, 1500]) settleTimers.push(setTimeout(() => scrollToActiveVerse(false, "instant"), ms));
}

// A hidden tab waits: the audio kept playing, so it catches up once visible,
// loading as many pages as the reciter got ahead by
async function syncToActiveVerse(catchUp = false) {
  const key = activeVerseKey.value;
  if (!key || !isRecitingThisSurah.value || document.hidden) return;
  const verseNumber = Number(key.split(":")[1]);
  let loaded = 0;
  while (lastLoadedPage.value && verseNumber >= lastLoadedPage.value.verseFrom) {
    if (!(await loadNextPage())) break;
    loaded++;
  }
  if (catchUp || loaded > 1) landOnActiveVerse();
  else scrollToActiveVerse();
}

watch(activeVerseKey, () => {
  if (recitation.followAlong) syncToActiveVerse();
});
// Tapping the player's title asks for the playing ayah, even after the reader scrolled away
watch(useState("recitation-locate", () => 0), () => syncToActiveVerse(true));

function handleVisibilityChange() {
  if (!document.hidden && recitation.followAlong) syncToActiveVerse(true);
}

const pageLoopRange = computed(() =>
  currentPageInfo.value
    ? { start: `${surahId}:${currentPageInfo.value.verseFrom}`, end: `${surahId}:${currentPageInfo.value.verseTo}` }
    : null,
);

// Recitation reached the end of this surah: count down, then continue with the next one
const AUTO_NEXT_SECONDS = 5;
const autoNextCountdown = ref<number | null>(null);
const nextSurahCard = ref<HTMLElement | null>(null);
let autoNextTimer: ReturnType<typeof setInterval> | null = null;

function cancelAutoNext() {
  if (autoNextTimer) clearInterval(autoNextTimer);
  autoNextTimer = null;
  autoNextCountdown.value = null;
}

// Client-side push keeps the same <audio> element, which the browser already
// let play, so ?play on the next page can start without another tap
function playNextSurah() {
  const next = nextSurah.value;
  if (!next) return;
  if (autoNextTimer) clearInterval(autoNextTimer);
  autoNextTimer = null;
  // 0 = navigating; teardown resets it once the route actually changes
  autoNextCountdown.value = 0;
  router.push({ path: `/${next.id}`, query: { play: null } });
}

watch(completedChapter, (finished) => {
  if (finished !== surahId || !nextSurah.value || isTornDown) return;
  recitation.loadTimings(nextSurah.value.id);
  recitation.loadTranslation(nextSurah.value.id);
  autoNextCountdown.value = AUTO_NEXT_SECONDS;
  autoNextTimer = setInterval(() => {
    autoNextCountdown.value = (autoNextCountdown.value ?? 1) - 1;
    if (autoNextCountdown.value === 0) playNextSurah();
  }, 1000);
  nextTick(() => nextSurahCard.value?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
});

// The store moved on to the next surah by itself (screen locked, see completeChapter): follow it.
// No ?play, so the new page joins the running playback instead of restarting it; teardown sees
// the destination surah already playing and leaves it alone.
watch(recitationChapter, (id, previous) => {
  // Only when this page was the one playing: a surah started from elsewhere must not pull the reader away
  if (id === null || id === surahId || previous !== surahId || isTornDown) return;
  router.push({ path: `/${id}` });
});

watch(recitationStatus, (s) => {
  if (s !== "idle") cancelAutoNext();
});

// Translation source change: reload every loaded Mushaf page in place.
// Load-more is paused meanwhile so the reloaded range can't drop new pages.
watch(
  () => selectedSourceId.value,
  async () => {
    if (isTornDown) return;
    // The cookie now holds the choice; a stale ?translation= would override it on reload
    if (route.query.translation !== undefined) {
      router.replace({ query: { ...route.query, translation: undefined } });
    }
    const generation = ++loadGeneration;
    reloadingGeneration = generation;
    const pages = mushafPageList.value.slice(
      firstLoadedIndex.value,
      lastLoadedIndex.value + 1,
    );
    const results = await Promise.all(pages.map(fetchPageVerses));
    if (reloadingGeneration === generation) reloadingGeneration = null;
    if (!isCurrent(generation)) return;
    if (results.every((r) => r !== null)) {
      currentSourceId.value = results[0]!.sourceId;
      verses.value = results.flatMap((r) => r!.verses);
    }
    await nextTick();
    // The new translation's length moves every row; the hint's ayah has to be found again
    if (reportHint.value && isRecitingThisSurah.value) scrollToActiveVerse(true);
    loadMoreIfSentinelVisible();
  },
);

// TODO: re-enable when QuranToolbar is unhidden
// // Toolbar handlers
// function handleBackClick() {
//   const page = currentPageInfo.value;
//   if (page && page.page > 1) {
//     router.push(`/page/${page.page}`);
//   } else {
//     router.push("/");
//   }
// }
// function handlePageChange(page: number) {
//   router.push(`/page/${page}`);
// }

// Pagination navigation (Seamless global navigation across the Mushaf)
const orderedPages = computed(() => {
  const mapping = globalPageMapping.value;
  if (!mapping) return [];
  const list: (MushafPage & { surahId: number; surahName: string })[] = [];
  for (const [sIdStr, pages] of Object.entries(mapping)) {
    const sId = parseInt(sIdStr);
    const surah = allSurahs.value.find((s) => s.id === sId);
    for (const p of pages) {
      list.push({ surahId: sId, surahName: surah?.name_thai || "", ...p });
    }
  }
  // Sort by page first, then by surahId
  list.sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    return a.surahId - b.surahId;
  });
  return list;
});

const currentIndex = computed(() => {
  return orderedPages.value.findIndex(
    (p) => p.surahId === surahId && p.page === currentPage.value,
  );
});

const prevPage = computed(() => {
  if (currentIndex.value <= 0) return null;
  return orderedPages.value[currentIndex.value - 1];
});

const nextPage = computed(() => {
  if (
    currentIndex.value === -1 ||
    currentIndex.value >= orderedPages.value.length - 1
  )
    return null;
  return orderedPages.value[currentIndex.value + 1];
});

// Names for the source switcher only load on the client; SEO text and schema need them at SSR
const { data: ssrSources } = await useAsyncData("translation-sources-seo", () =>
  apiFetch<ApiResponse<TranslationSource[]>>("/translation-sources"),
);

// Only sources in INDEXED_SOURCE_IDS get their own canonical (?translation=N); others canonical to the plain URL
const indexedSourceId = computed(() => {
  const requested = Number(route.query.translation);
  return isIndexedSource(requested) && currentSourceId.value === requested ? requested : null;
});

const indexedSource = computed(() =>
  indexedSourceId.value
    ? ssrSources.value?.data?.find((s) => s.id === indexedSourceId.value)
    : undefined,
);

// Source name and kind from SSR data, so server and hydration render the same attribution and grouping
const currentSource = computed(() => ssrSources.value?.data?.find((s) => s.id === currentSourceId.value));
const sourceLabel = computed(() => currentSource.value?.name ?? currentSourceName.value);
const isMukhtasar = computed(() => !!currentSource.value?.name.includes("มุคตะศ็อร"));

// Study layers ship behind runtimeConfig.public.studyMode until their content is approved
const studyEnabled = computed(() => useRuntimeConfig().public.studyMode === true);

// Al-Mukhtasar repeats one explanation under each ayah it covers; consecutive repeats
// render once as a group. Arrays are reused per first verse so loading another page
// doesn't hand every existing block a new prop.
const blockCache = new WeakMap<Verse, Verse[]>();
function stableBlock(block: Verse[]): Verse[] {
  const cached = blockCache.get(block[0]!);
  if (cached && cached.length === block.length && cached.every((v, i) => v === block[i])) return cached;
  blockCache.set(block[0]!, block);
  return block;
}

const verseBlocks = computed(() =>
  isMukhtasar.value
    ? groupConsecutiveIdentical(verses.value, (v) => v.translation).map(stableBlock)
    : verses.value.map((v) => stableBlock([v])),
);

type ReadingItem =
  | { kind: "page"; key: string; page: number; hidden: boolean }
  | { kind: "block"; key: number; verses: Verse[]; page?: number; topics: AyahTopic[] };

// Mushaf page markers between blocks; a group crossing a page boundary stays whole
// with the marker placed before it
const readingItems = computed<ReadingItem[]>(() => {
  const pages = mushafPageList.value.slice(firstLoadedIndex.value, lastLoadedIndex.value + 1);
  const items: ReadingItem[] = [];
  let next = 0;
  for (const block of verseBlocks.value) {
    const firstVerse = block[0]!.verseNumber;
    const lastVerse = block[block.length - 1]!.verseNumber;
    while (next < pages.length && pages[next]!.verseFrom <= lastVerse) {
      items.push({ kind: "page", key: `page-${pages[next]!.page}`, page: pages[next]!.page, hidden: next === 0 });
      next++;
    }
    const page = pages.findLast((p) => p.verseFrom <= firstVerse)?.page;
    // A Mukhtasar group can hold the start of more than one topic; all their headings go above it
    const topics = ayahTopics.value?.topics.filter((t) => t.from >= firstVerse && t.from <= lastVerse) ?? [];
    items.push({ kind: "block", key: firstVerse, verses: block, page, topics });
  }
  return items;
});

const showBismillah = surahId !== 1 && surahId !== 9;
const prevSurah = computed(() => allSurahs.value.find((s) => s.id === surahId - 1) ?? null);

const pageTitle = computed(() => {
  const siteName = "read.quran.in.th";
  if (!currentSurah.value) return `อ่านอัลกุรอานออนไลน์ พร้อมคำแปลภาษาไทย | ${siteName}`;

  const page = currentPageInfo.value;
  const surah = currentSurah.value;
  const indexedName = indexedSource.value?.short_name ?? indexedSource.value?.name;
  const source = indexedName
    ? ` ฉบับ${indexedName}`
    : currentSourceName.value ? ` (${currentSourceName.value})` : "";
  const name = `ซูเราะห์${surah.name_thai} (${surah.name_meaning_thai})`;

  // The surah's first section is its landing page (/N), so it is titled for the whole surah
  if (page?.verseFrom === 1) {
    return `${name} แปลไทย ครบ ${surah.verses_count} อายะฮ์${source} | ${siteName}`;
  }
  const ayahRange = page ? ` อายะฮ์ที่ ${page.verseFrom}-${page.verseTo}` : "";
  return `${name}${ayahRange} แปลไทย${source} | ${siteName}`;
});

// Opens with the section's first ayah in Thai, so search snippets and AI answers quote real content
const firstAyahExcerpt = computed(() => {
  const first = ssrData.value?.success ? ssrData.value.data.verses[0] : undefined;
  const text = first?.translation?.replace(/\s*\(\*\d+\*\)/g, "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > 110 ? `${text.slice(0, 110).trimEnd()}…` : text;
});

const pageDescription = computed(() => {
  if (!currentSurah.value) {
    return 'อ่านอัลกุรอานออนไลน์พร้อมคำแปลภาษาไทย ฟังเสียงอ่านอัลกุรอาน เลือกอ่านตามซูเราะห์หรือหน้า สะดวกและใช้งานง่าย';
  }

  const page = currentPageInfo.value;
  const surah = currentSurah.value;
  const quote = firstAyahExcerpt.value ? ` “${firstAyahExcerpt.value}”` : "";
  const sourceNote = indexedSource.value
    ? ` ฉบับ${indexedSource.value.short_name ?? indexedSource.value.name}`
    : "";

  if (page?.verseFrom === 1) {
    const place = surah.revelation_place === "makkiyah" ? "มักกียะฮ์" : "มะดะนียะฮ์";
    return `ซูเราะห์${surah.name_thai} (${surah.name_simple}) ${place} ${surah.verses_count} อายะฮ์${quote} อ่านแปลไทยครบทั้งซูเราะห์${sourceNote} พร้อมฟังเสียงอ่าน`;
  }
  const where = `ซูเราะห์${surah.name_thai} (${surah.name_simple})${page ? ` อายะฮ์ที่ ${page.verseFrom}-${page.verseTo}` : ""}`;
  return `${where}${quote} อ่านพร้อมคำแปลภาษาไทย${sourceNote} และฟังเสียงอ่านอัลกุรอาน`;
});

// Link preview card, drawn by the quran-og worker. A shared link carries the card's design
// (?to=&bg=&tc=, from the share sheet); a plain link gets the default card for its section.
const { public: { ogBaseUrl } } = useRuntimeConfig();
const ogImage = computed(() => {
  const from = ayahParam ?? currentPageInfo.value?.verseFrom ?? 1;
  const params = new URLSearchParams();
  const toRaw = Number(route.query.to);
  const versesCount = currentSurah.value?.verses_count ?? from;
  if (Number.isInteger(toRaw) && toRaw > from) params.set("to", String(Math.min(toRaw, from + 9, versesCount)));
  if (sourceParam) params.set("t", String(sourceParam));
  const design = designFromQuery(route.query.bg, route.query.tc);
  if (design) {
    const { background, text } = designColors(design);
    params.set("bg", [background.base, ...background.blobs].map((c) => c.slice(1)).join("."));
    if (background.scrim) params.set("s", String(Math.round(background.scrim * 100)));
    params.set("tc", text.slice(1));
  }
  const query = params.toString();
  return `${ogBaseUrl}/${surahId}/${from}.jpg${query ? `?${query}` : ""}`;
});

// From site config, not the request: ISR would bake in whichever host first asked for the page
const baseUrl = useSiteConfig().url.replace(/\/$/, "");
const canonicalPath = computed(() =>
  currentPageInfo.value ? surahPagePath(surahId, currentPageInfo.value) : `/${surahId}`,
);
const canonicalUrl = computed(
  () => `${baseUrl}${canonicalPath.value}${indexedSourceId.value ? `?translation=${indexedSourceId.value}` : ""}`,
);

// Facebook re-reads the page at og:url, so a shared design must stay in it or the preview falls
// back to the plain card. Only the card's own parameters are kept; rel=canonical stays plain
// except for indexed sources, whose og:url follows the canonical path.
const siteUrl = useSiteConfig().url.replace(/\/$/, "");
const shareObjectUrl = computed(() => {
  const params = new URLSearchParams();
  for (const key of ["translation", "to", "bg", "tc"]) {
    const value = route.query[key];
    if (typeof value === "string" && /^[0-9a-z]{1,12}$/i.test(value)) params.set(key, value);
  }
  const path = indexedSourceId.value ? canonicalPath.value : ayahParam ? `/${surahId}/${ayahParam}` : `/${surahId}`;
  const query = params.toString();
  return `${siteUrl}${path}${query ? `?${query}` : ""}`;
});

useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description: pageDescription,
  ogDescription: pageDescription,
  ogImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: "image/jpeg",
  ogImageAlt: pageTitle,
  twitterImage: ogImage,
  ogUrl: shareObjectUrl,
})

// A link to one ayah inside a section (/50/3, where the section starts at /50) points agents at that
// ayah's Markdown, in the translation the URL asked for; section URLs keep the whole-surah Markdown.
const markdownHref = computed(() => {
  if (ayahParam && `/${surahId}/${ayahParam}` !== canonicalPath.value) {
    return `/${surahId}/${ayahParam}.md${sourceParam ? `?translation=${sourceParam}` : ""}`;
  }
  return `/${surahId}.md${indexedSourceId.value ? `?translation=${indexedSourceId.value}` : ""}`;
});

useHead({
  link: computed(() => {
    const links: { rel: string; href: string; type?: string }[] = [
      { rel: "canonical", href: canonicalUrl.value },
      { rel: "alternate", type: "text/markdown", href: markdownHref.value },
    ];

    if (prevPage.value) {
      links.push({
        rel: "prev",
        href: `${baseUrl}${surahPagePath(prevPage.value.surahId, prevPage.value)}`,
      });
    }

    if (nextPage.value) {
      links.push({
        rel: "next",
        href: `${baseUrl}${surahPagePath(nextPage.value.surahId, nextPage.value)}`,
      });
    }

    return links;
  }),
})

// nuxt-schema-org's i18n defaults add an empty workTranslation to WebSite; a replacing node drops it.
// Only where the schema.org plugin runs (the server, and the browser in dev): in a production browser
// it would render as an empty, unparseable ld+json script.
const siteConfig = useSiteConfig();
if (import.meta.server || import.meta.dev) useHead({
  script: [
    {
      type: "application/ld+json",
      key: "schema-org-website",
      tagDuplicateStrategy: "replace",
      // @ts-expect-error nodes is consumed by the schema.org unhead plugin
      nodes: [
        defineWebSite({
          "@id": `${siteUrl}/#website`,
          url: `${siteUrl}/`,
          name: siteConfig.name,
          description: siteConfig.description,
          inLanguage: "th",
        }),
      ],
    },
  ],
});

useSchemaOrg([
  defineWebPage({
    "@id": () => `${canonicalUrl.value}#webpage`,
    url: canonicalUrl,
  }),
  defineBreadcrumb({
    itemListElement: [
      { name: 'หน้าแรก', item: '/' },
      { name: computed(() => currentSurah.value?.name_thai ?? 'ซูเราะห์') },
    ],
  }),
  defineArticle({
    headline: computed(() => currentSurah.value ? `ซูเราะห์ ${currentSurah.value.name_thai}` : 'อัลกุรอานแปลไทย'),
    description: pageDescription,
    inLanguage: 'th',
    translationOfWork: {
      "@type": "Book",
      name: "อัลกุรอาน",
      alternateName: "Al-Quran",
      inLanguage: "ar",
      sameAs: "https://www.wikidata.org/wiki/Q428",
    },
    translator: computed(() => {
      const source = ssrSources.value?.data?.find((s) => s.id === currentSourceId.value);
      const name = source?.author ?? source?.name.replace(/\s*\(พร้อมเชิงอรรถ\)$/, "");
      return name ? { "@type": "Organization", name } : undefined;
    }),
  }),
])
</script>

<template>
  <!-- Wider screens read the Arabic a step larger than the same setting on a phone -->
  <div
    class="min-h-screen bg-canvas font-sans text-fg [--reader-scale:var(--reader-base)] md:[--reader-scale:calc(var(--reader-base)*1.15)]"
    :style="{ '--reader-base': readerScale }"
  >
    <ReadingReaderTopBar
      v-if="currentSurah"
      :surah-id="surahId"
      :surah-name="currentSurah.name_thai"
      :ayah-from="currentPageInfo?.verseFrom"
      :ayah-to="currentPageInfo?.verseTo"
      :page="currentPageInfo?.page"
      :juz="currentPageInfo ? juzOfPage(currentPageInfo.page) : undefined"
      :menu-open="contentsOpen || (isWide && !columnHidden)"
      @settings="settingsOpen = true"
      @menu="toggleContents"
    >
      <template #mode>
        <UiPillButton :to="`/page/${currentPageInfo?.page ?? currentPage}`" class="whitespace-nowrap">
          <svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14" /><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" /></svg>
          โหมดหนังสือ
        </UiPillButton>
      </template>
    </ReadingReaderTopBar>

    <ReadingReaderShell>
      <template #left>
        <ReadingContentsRail
          v-if="currentSurah"
          :surah-id="surahId"
          :surah-name="currentSurah.name_thai"
          :expanded="contentsOpen"
          @expand="openContents"
        />
        <ReadingContentsPanel
          v-model:open="contentsOpen"
          :column-hidden="columnHidden"
          :surahs="allSurahs"
          :surah-id="surahId"
          :pages="mushafPageList"
          :current-page="currentPage"
          :topics="ayahTopics?.topics"
          :current-ayah="lastVisibleAyah"
          :section="contentsSection"
          :request="contentsRequest"
        />
      </template>
      <template #right>
        <ReadingStudyPanelFrame :study-key="studyKey" @close="studyKey = null">
          <template v-if="studyEnabled" #default="{ surah, ayah }">
            <LazyStudyContent :verse-key="`${surah}:${ayah}`" variant="panel" hide-header />
          </template>
        </ReadingStudyPanelFrame>
      </template>

      <div class="pb-28" :style="contentPadding">
        <!-- From tablet up the toggle sits in the header -->
        <div class="px-5 pt-3 md:hidden">
          <UiPillButton :to="`/page/${currentPageInfo?.page ?? currentPage}`" class="whitespace-nowrap">
            <svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14" /><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" /></svg>
            โหมดหนังสือ
          </UiPillButton>
        </div>

        <div v-if="fetchStatus === 'error'" class="px-5 py-12 text-center text-fg-2">
          เกิดข้อผิดพลาดในการโหลดข้อมูล กรุณาลองใหม่อีกครั้ง
        </div>
        <div v-else-if="error" class="px-5 py-12 text-center text-fg-2">
          {{ error }}
        </div>

        <template v-else-if="fetchStatus === 'success' && currentSurah">
          <div v-if="prevSurah" class="flex px-5 pt-2 md:pt-4">
            <NuxtLink
              :to="`/${prevSurah.id}`"
              class="-ml-2 inline-flex min-h-10 items-center gap-1 rounded-full pr-3 pl-1.5 text-[13px] text-fg-muted transition-colors hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
              ซูเราะห์ก่อนหน้า
              <span class="font-semibold text-fg-2">{{ prevSurah.id }} · {{ prevSurah.name_thai }}</span>
            </NuxtLink>
          </div>
          <ReadingSurahCard
            id="surah-header"
            class="mx-5"
            :class="prevSurah ? 'mt-1.5 md:mt-2' : 'mt-3.5 md:mt-6'"
            :number="currentSurah.id"
            :name-arabic="currentSurah.name_arabic"
            :name-thai="currentSurah.name_thai"
            :meaning="currentSurah.name_meaning_thai"
            :revelation-place="currentSurah.revelation_place"
            :verses-count="currentSurah.verses_count"
            :page-from="mushafPageList[0]?.page"
            :page-to="mushafPageList[mushafPageList.length - 1]?.page"
          />

          <!-- Load previous Mushaf page (crawlable link; JS loads in place) -->
          <a
            v-if="prevUnloadedPage"
            :href="surahPagePath(surahId, prevUnloadedPage)"
            class="mx-5 mt-4 flex items-center justify-center gap-3 rounded-[14px] border border-dashed border-line px-3.5 py-3 transition-colors hover:border-fg-subtle hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
            @click.prevent="loadPrevPage"
          >
            <span class="flex flex-col items-center gap-0.5 text-center">
              <span class="text-sm font-semibold">{{ isLoadingPrev ? "กำลังโหลดอายะห์ก่อนหน้า…" : "↑ โหลดอายะห์ก่อนหน้า" }}</span>
              <span class="text-xs tabular-nums text-fg-muted">อายะห์ {{ prevUnloadedPage.verseFrom }}–{{ prevUnloadedPage.verseTo }}</span>
            </span>
            <svg v-if="isLoadingPrev" class="size-4 animate-spin text-fg-muted" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
          </a>

          <!-- Scroll anchor for first verse -->
          <div id="first-verse" />

          <div class="flex flex-col px-2">
            <template v-for="item in readingItems" :key="item.key">
              <div
                v-if="item.kind === 'page'"
                :data-mushaf-page="item.page"
                class="mt-4 flex justify-center"
                :class="item.hidden && 'sr-only'"
              >
                <span class="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-fg-muted">หน้า {{ item.page }}</span>
              </div>
              <template v-else>
                <p
                  v-if="showBismillah && item.verses[0]!.verseNumber === 1"
                  dir="rtl"
                  lang="ar"
                  class="px-3 pt-[18px] pb-1.5 text-center font-arabic text-[26px] leading-[2] text-fg"
                >
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </p>
                <ReadingTopicHeading
                  v-for="(topic, i) in item.topics"
                  :key="`topic-${topic.from}`"
                  :data-ayah-heading="i === 0 ? item.key : undefined"
                  :topic="topic"
                />
                <ReadingAyahBlock
                  :verses="item.verses"
                  :surah-number="currentSurah.id"
                  :surah-name="currentSurah.name_thai"
                  :get-words="quranStore.getWordsForVerse"
                  :is-font-loaded="isFontLoaded"
                  :source-id="currentSourceId"
                  :source-name="sourceLabel"
                  :is-mukhtasar="isMukhtasar"
                  :page-number="item.page"
                  :study-enabled="studyEnabled"
                  :study-active="studyKey === `${surahId}:${item.verses[0]!.verseNumber}`"
                  @study="studyKey = `${surahId}:${$event}`"
                />
              </template>
            </template>
          </div>

          <nav aria-label="ไปหน้าก่อนหรือถัดไป" class="grid grid-cols-2 gap-2.5 px-5 pt-4">
            <NuxtLink
              v-if="prevSurah"
              :to="`/${prevSurah.id}`"
              class="col-start-1 flex flex-col gap-0.5 rounded-[14px] border border-line px-3.5 py-3 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span class="text-xs text-fg-muted">← ซูเราะห์ก่อนหน้า</span>
              <span class="truncate text-sm font-semibold">{{ prevSurah.name_thai }}</span>
            </NuxtLink>

            <!-- Next Mushaf page: auto-loads near the viewport; plain link for crawlers -->
            <a
              v-if="nextUnloadedPage"
              ref="nextSentinel"
              :href="surahPagePath(surahId, nextUnloadedPage)"
              class="col-start-2 flex flex-col items-end gap-0.5 rounded-[14px] bg-night px-3.5 py-3 text-right text-white dark:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              @click.prevent="loadNextPage"
            >
              <span class="flex items-center gap-1.5 text-xs text-on-dark-muted">
                <svg v-if="isLoadingNext" class="size-3.5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
                {{ isLoadingNext ? "กำลังโหลด…" : "อายะห์ถัดไป ↓" }}
              </span>
              <span class="text-sm font-semibold">อายะห์ {{ nextUnloadedPage.verseFrom }}–{{ nextUnloadedPage.verseTo }}</span>
            </a>

            <!-- End of surah -->
            <a
              v-else-if="nextSurah"
              ref="nextSurahCard"
              :href="`/${nextSurah.id}`"
              class="col-start-2 flex items-center gap-2 rounded-[14px] bg-night py-3 pr-2.5 pl-3.5 text-white dark:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              @click="autoNextCountdown !== null && ($event.preventDefault(), autoNextCountdown && playNextSurah())"
            >
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="text-xs text-on-dark-muted">
                  <template v-if="autoNextCountdown === null">ซูเราะห์ถัดไป →</template>
                  <template v-else-if="autoNextCountdown > 0">เล่นต่อใน {{ autoNextCountdown }} วินาที</template>
                  <template v-else>กำลังเปิด…</template>
                </span>
                <span class="truncate text-sm font-semibold">{{ nextSurah.name_thai }}</span>
              </span>
              <span v-if="autoNextCountdown !== null" class="relative flex size-9 shrink-0 items-center justify-center">
                <template v-if="autoNextCountdown">
                  <svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                    <circle cx="18" cy="18" r="14" stroke="currentColor" stroke-width="2.5" class="opacity-25" />
                    <circle cx="18" cy="18" r="14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" pathLength="100" stroke-dasharray="100" class="animate-countdown-ring" />
                  </svg>
                  <!-- pt-px: IBM Plex Sans Thai's tall ascent sits digits ~0.6px above center -->
                  <span class="pt-px text-xs leading-none font-bold tabular-nums">{{ autoNextCountdown }}</span>
                </template>
                <svg v-else class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
              </span>
            </a>
          </nav>
          <button
            v-if="autoNextCountdown"
            type="button"
            class="mx-auto mt-2 flex h-11 items-center px-4 text-sm text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            @click="cancelAutoNext"
          >
            ยกเลิกการเล่นต่อ
          </button>
        </template>
      </div>
    </ReadingReaderShell>

    <ClientOnly>
      <ReadingTopicScrubber
        v-if="isPhone && ayahTopics && ayahTopics.topics.length >= MIN_TOPICS_FOR_LINES"
        :surah="surahId"
        :topics="ayahTopics.topics"
        :ayah="topAyah"
        @jump="jumpToAyah"
      />
      <ReadingRecitationPlayerBar :loop-range="pageLoopRange" />
    </ClientOnly>

    <LazyStudySheet v-if="studyEnabled" />

    <LazySettingsReaderSettingsModal
      v-if="settingsMounted"
      v-model:visible="settingsOpen"
      player-settings
      @open-player-settings="openPlayerSettings"
    />
  </div>
</template>
