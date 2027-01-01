<script setup lang="ts">
/**
 * MushafPageView — renders a single Mushaf page with its lines of QCF glyphs.
 * Transparent by default; `sheet` gives it the paper-sheet look.
 * Pages 1-2 use center alignment and don't stretch to fill full height.
 *
 * Applies the mushaf scale class (from mushaf-scales.css) at the page level
 * so --mushaf-font-size, --mushaf-line-height, and --mushaf-line-width
 * all cascade down to MushafLine and GlyphWord children.
 *
 * Surah headers (name glyph + bismillah) are injected before the first verse
 * line when a new surah starts on this page.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useMushafStore } from "~/stores/mushafStore";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import type { QuranWord } from "~/types/quran";
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";
import { toArabicDigits } from "~/helpers/arabicDigits";
import { MUSHAF_LOCKED_FONT, provideLockedQuranFont } from "~/composables/useQuranFont";
import { HIFZ_PAGE_KEY } from "~/composables/selectedVerse";
import { juzOfPage, juzTitle } from "~/utils/juz";
import { useHifzStore } from "~/stores/hifzStore";

interface Props {
  pageNumber: number;
  isFontLoaded: (pageNumber: number) => boolean;
  /** Paper sheet styling for a standalone page (not inside a spread) */
  sheet?: boolean;
  /** Tighter footer so a full page fits its container height */
  compact?: boolean;
  /** The page's outer edge, away from the spine, where the recall-test buttons sit */
  eyeSide?: "left" | "right";
}

const props = withDefaults(defineProps<Props>(), { sheet: false, compact: false, eyeSide: "right" });
const emit = defineEmits<{ wordClick: [verseKey: string] }>();
const mushafStore = useMushafStore();
const fontSettings = useFontSettingsStore();
const { fontScale } = storeToRefs(fontSettings);
const hifz = useHifzStore();

provide(HIFZ_PAGE_KEY, true);

// ── Recall test: an eye beside each colour block. Glyph taps stay with the translation ──

const content = ref<HTMLElement | null>(null);
const bandHover = ref<string | null>(null);
const blockSpans = ref<{ id: string; top: number; bottom: number; total: number }[]>([]);

function measureBlocks() {
  const root = content.value;
  if (!root || !hifz.isHifzColorEnabled) {
    blockSpans.value = [];
    return;
  }
  const origin = root.getBoundingClientRect().top;
  blockSpans.value = hifz.getPageBlocks(props.pageNumber).flatMap((block) => {
    const id = `${props.pageNumber}:${block.block_index}`;
    const rects = [...root.querySelectorAll<HTMLElement>(`[data-hifz-block="${id}"]`)].map(el => el.getBoundingClientRect());
    if (!rects.length) return [];
    return [{
      id,
      top: Math.min(...rects.map(r => r.top)) - origin,
      bottom: Math.max(...rects.map(r => r.bottom)) - origin,
      total: block.ayah_keys.length,
    }];
  });
}

function onBandOver(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  const target = e.target as HTMLElement;
  if (target.closest("[data-hifz-eye]")) return;
  bandHover.value = target.closest<HTMLElement>("[data-hifz-block]")?.dataset.hifzBlock ?? null;
}

// Touch has no hover, so pressing and holding a band shows that block's eye alone. The eye stays
// after the finger lifts so it can be tapped, and the release is not taken as a tap on the ayah.
const HOLD_MS = 350;
const HOLD_SLOP = 10;
let holdTimer: ReturnType<typeof setTimeout> | undefined;
let holdStart: { x: number; y: number } | null = null;
let swallowClick = false;

function cancelHold() {
  clearTimeout(holdTimer);
  holdStart = null;
}

function onBandDown(e: PointerEvent) {
  if (e.pointerType === "mouse") return;
  const target = e.target as HTMLElement;
  if (target.closest("[data-hifz-eye]")) return;
  swallowClick = false;
  bandHover.value = null;
  cancelHold();
  const id = target.closest<HTMLElement>("[data-hifz-block]")?.dataset.hifzBlock;
  if (!id) return;
  holdStart = { x: e.clientX, y: e.clientY };
  holdTimer = setTimeout(() => {
    bandHover.value = id;
    swallowClick = true;
    holdStart = null;
  }, HOLD_MS);
}

function onBandMove(e: PointerEvent) {
  if (holdStart && Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > HOLD_SLOP) cancelHold();
}

function takeSwallowedClick() {
  if (!swallowClick) return false;
  swallowClick = false;
  return true;
}

// A held press opens the phone's text menu; the eye replaces it
function onBandContextMenu(e: Event) {
  if (swallowClick) e.preventDefault();
}

// With the colours on, every tap on the page is a memorise action (see hifz.tapAyah).
// Glyph taps reach the translation only when the colours are off.
function onWordClick(verseKey: string) {
  if (takeSwallowedClick()) return;
  if (hifz.isHifzColorEnabled && hifz.blockFor(props.pageNumber, verseKey)) {
    hifz.tapAyah(props.pageNumber, verseKey);
    return;
  }
  emit("wordClick", verseKey);
}

// The colour either side of a line belongs to the ayah beside it
function onBandClick(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest(".quran-word, [data-hifz-eye]")) return;
  if (takeSwallowedClick()) return;
  const verseKey = target.closest<HTMLElement>("[data-verse-key]")?.dataset.verseKey;
  if (verseKey && hifz.isHifzColorEnabled) hifz.tapAyah(props.pageNumber, verseKey);
}

function blockRef(id: string) {
  const index = Number(id.split(":")[1]);
  const block = hifz.getPageBlocks(props.pageNumber).find(b => b.block_index === index);
  return block ? { id, block } : null;
}

function pressEye(id: string) {
  const ref = blockRef(id);
  if (ref) hifz.pressEye(ref);
}

let contentObserver: ResizeObserver | null = null;
onMounted(() => {
  contentObserver = new ResizeObserver(() => {
    measureBlocks();
    measureHead();
  });
  watch(content, (el, old) => {
    if (old) contentObserver?.unobserve(old);
    if (el) contentObserver?.observe(el);
    measureBlocks();
    measureHead();
  }, { immediate: true });
});
onBeforeUnmount(() => {
  contentObserver?.disconnect();
  wordObserver?.disconnect();
  cancelAnimationFrame(headFrame);
  cancelHold();
});
watch(() => props.pageNumber, () => {
  bandHover.value = null;
  cancelHold();
});
watch([() => hifz.isHifzColorEnabled, () => hifz.engine, () => props.pageNumber, () => mushafStore.pageWordsCache.get(props.pageNumber)], async () => {
  await nextTick();
  measureBlocks();
  measureHead();
});

// ── Running head: the juz and the surah, as printed above every Mushaf page ──
const juz = computed(() => juzOfPage(props.pageNumber));
const juzLabel = computed(() => juzTitle(juz.value));
// The HeaderJuz font draws juz N at U+E000 + N
const juzGlyph = computed(() => String.fromCodePoint(0xe000 + juz.value));
// The head lines up with the text block, not the page box: QCF lines are centred and slightly
// narrower than the page, so the labels take the ink's own left and right edges
const pageEl = ref<HTMLElement | null>(null);
const headInset = ref({ left: 0, right: 0 });
function measureHead() {
  const page = pageEl.value;
  const words = content.value?.querySelectorAll<HTMLElement>(".quran-word");
  if (!page || !words?.length) return;
  const box = page.getBoundingClientRect();
  let left = Infinity;
  let right = -Infinity;
  for (const word of words) {
    const r = word.getBoundingClientRect();
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  }
  headInset.value = { left: Math.max(0, left - box.left), right: Math.max(0, box.right - right) };
}

// The text width changes without the page box resizing: glyph fonts load late and a fitted page
// enlarges its glyphs after the first layout, so the words themselves are watched
let wordObserver: ResizeObserver | null = null;
let headFrame = 0;
function scheduleHeadMeasure() {
  cancelAnimationFrame(headFrame);
  headFrame = requestAnimationFrame(measureHead);
}
async function observeWords() {
  await nextTick();
  wordObserver?.disconnect();
  wordObserver ??= new ResizeObserver(scheduleHeadMeasure);
  content.value?.querySelectorAll<HTMLElement>(".quran-word").forEach(word => wordObserver!.observe(word));
  scheduleHeadMeasure();
}
const headSurahGlyph = computed(() => {
  const first = mushafStore.pageWordsCache.get(props.pageNumber)?.find(w => w.verse_key);
  return first ? getSurahNameGlyph(Number(first.verse_key!.split(":")[0])) : "";
});

watch([content, () => mushafStore.pageWordsCache.get(props.pageNumber)], observeWords);

// Other fonts break the page's line alignment; the saved font still applies outside the Mushaf
provideLockedQuranFont(MUSHAF_LOCKED_FONT);

const lines = computed<Record<number, QuranWord[]>>(() => {
  return mushafStore.getPageLines(props.pageNumber);
});

const sortedLineNumbers = computed<number[]>(() => {
  return Object.keys(lines.value)
    .map(Number)
    .sort((a, b) => a - b);
});

const hasWords = computed(() => sortedLineNumbers.value.length > 0);

// Pages 1 and 2 have fewer words per line — center-align, don't stretch height
const isCentered = computed(() => props.pageNumber <= 2);

/** Maps to the V2 classes in mushaf-scales.css (e.g. "qcf-v2-scale-3") */
const scaleClass = computed(() => `qcf-v2-scale-${fontScale.value}`);

// ── Surah header detection ──

const surahStarts = computed(() => {
  return mushafStore.getSurahStartsOnPage(props.pageNumber);
});

/**
 * For each surah that starts on this page, compute:
 *  - The surah name glyph character
 *  - Whether to show bismillah
 *  - At which line the header should be inserted (before firstVerseLine)
 */
interface SurahHeaderInfo {
  surahId: number;
  glyph: string;
  showBismillah: boolean;
  insertBeforeLine: number;
}

const surahHeaders = computed<SurahHeaderInfo[]>(() => {
  return surahStarts.value.map((start) => ({
    surahId: start.surahId,
    glyph: getSurahNameGlyph(start.surahId),
    showBismillah: start.hasBismillah,
    insertBeforeLine: start.firstVerseLine,
  }));
});

/** Check if a surah header should be shown before a given line number. */
function getHeaderBeforeLine(lineNumber: number): SurahHeaderInfo | undefined {
  return surahHeaders.value.find((h) => h.insertBeforeLine === lineNumber);
}

// In print a banner can close the page before its surah; here it always opens the surah's own page,
// which then holds more than 15 lines' worth. The phone rules size the lines from these counts
const lineCounts = computed(() => ({
  "--page-lines": sortedLineNumbers.value.length + surahHeaders.value.filter((h) => h.showBismillah).length,
  "--page-banners": surahHeaders.value.length,
}));

// Bismillah words (loaded from 1:1 positions 1-4)
const bismillahWords = computed<QuranWord[]>(() => {
  return mushafStore.bismillahWords?.slice(0, 4) ?? [];
});
const hasBismillahWords = computed(() => bismillahWords.value.length === 4);
</script>

<template>
  <div
    ref="pageEl"
    class="mushaf-page relative"
    :class="[scaleClass, { 'paper-surface': sheet, 'mushaf-page--compact': compact }]"
  >
    <!-- Running head. A fitted page has no height to spare, so its head sits in the slot's top margin -->
    <div
      v-if="hasWords"
      dir="rtl"
      class="flex items-baseline justify-between gap-3 text-ink-muted"
      :class="sheet ? 'pt-2 pb-1' : 'absolute inset-x-0 bottom-[calc(100%+var(--running-head-gap,4px))]'"
      :style="{ paddingLeft: `${headInset.left}px`, paddingRight: `${headInset.right}px` }"
      lang="ar"
    >
      <span class="running-head-pill running-head-juz" :aria-label="juzLabel">{{ juzGlyph }}</span>
      <span class="running-head-pill running-head-surah" aria-hidden="true">{{ headSurahGlyph }}</span>
    </div>

    <!-- Page content -->
    <div
      v-if="hasWords"
      ref="content"
      class="mushaf-page-content relative"
      :style="lineCounts"
      :class="{ 'mushaf-page-content--centered': isCentered, 'select-none [-webkit-touch-callout:none]': hifz.isHifzColorEnabled }"
      @pointerover="onBandOver"
      @pointerleave="bandHover = null"
      @click="onBandClick"
      @pointerdown="onBandDown"
      @pointermove="onBandMove"
      @pointerup="cancelHold"
      @pointercancel="cancelHold"
      @contextmenu="onBandContextMenu"
    >
      <button
        v-for="span in blockSpans"
        :key="span.id"
        type="button"
        data-hifz-eye
        :aria-label="hifz.revealedCount(span.id) === null ? 'ซ่อนช่วงนี้เพื่อทดสอบความจำ' : 'จบการทดสอบช่วงนี้'"
        class="absolute z-10 flex h-7 min-w-7 -translate-y-1/2 cursor-pointer items-center justify-center gap-1 rounded-full bg-paper-pill px-1.5 text-ink-icon shadow-pill transition-opacity duration-150 hover:text-ink"
        :class="[
          eyeSide === 'right' ? (sheet ? 'right-0' : 'right-0 md:-right-3.5') : (sheet ? 'left-0' : 'left-0 md:-left-3.5'),
          bandHover === span.id ? 'opacity-100' : 'pointer-events-none opacity-0',
        ]"
        :style="{ top: `${(span.top + span.bottom) / 2}px` }"
        @click="pressEye(span.id)"
      >
        <svg v-if="hifz.revealedCount(span.id) === null" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.7 5.1A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.7 2.7" /><path d="M6.6 6.6A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m2 2 20 20" /></svg>
        <template v-else>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
          <span class="text-[11px] font-medium tabular-nums">{{ hifz.revealedCount(span.id) }}/{{ span.total }}</span>
        </template>
      </button>
      <template
        v-for="lineNum in sortedLineNumbers"
        :key="`p${pageNumber}-l${lineNum}`"
      >
        <!-- Surah header (name + bismillah) before the first verse line -->
        <div
          v-if="getHeaderBeforeLine(lineNum)"
          class="surah-header-block"
          dir="rtl"
        >
          <MushafSurahHeaderFrame class="my-[0.2em]">
            <span class="surah-name-pill">{{
              getHeaderBeforeLine(lineNum)!.glyph
            }}</span>
          </MushafSurahHeaderFrame>
          <!-- Bismillah (not for Surah 9) -->
          <MushafBismillahLine
            v-if="
              getHeaderBeforeLine(lineNum)!.showBismillah && hasBismillahWords
            "
            :words="bismillahWords"
            :is-font-loaded="isFontLoaded(1)"
          />
        </div>

        <!-- Regular verse line -->
        <MushafLine
          :words="lines[lineNum] ?? []"
          :is-font-loaded="isFontLoaded"
          :centered="isCentered"
          @word-click="onWordClick"
        />
      </template>
    </div>

    <!-- Loading spinner -->
    <div v-else class="mushaf-page-loading">
      <InkSpinner />
    </div>

    <!-- Page number footer -->
    <div class="mushaf-page-footer" lang="ar">
      {{ toArabicDigits(pageNumber) }}
    </div>
    <slot />
  </div>
</template>

<style scoped>
.mushaf-page {
  display: flex;
  flex-direction: column;
  flex: 1;
  width: 100%;
  max-width: 100%;
  margin: 0 auto;
  padding: 0;
}

/* Tablet+: page width scales with font size via --mushaf-line-width. A phone on its side keeps the phone rules */
@media (width >= 768px) and (height > 500px), (width >= 1024px) {
  .mushaf-page {
    max-width: var(--mushaf-line-width, 56cqh);
    padding: 0;
  }
}

/* Page lines: stack naturally using intrinsic line-height */
.mushaf-page-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

/* Phone: the font follows the width, so the page has height to spare. The lines open up to
   fill it, as in a printed Mushaf, but no wider than 1.85 glyph sizes. 15.5 slots, not 15,
   leave room for a surah header that is taller than the two lines it stands in for. A page with
   more than that on it (see lineCounts) is measured from its own lines and banners */
@media (width < 768px), (orientation: landscape) and (height <= 500px) and (width < 1024px) {
  .mushaf-page-content:not(.mushaf-page-content--centered) {
    container-type: size;
    --banner-height: calc(var(--mushaf-font-size, 5.3vw) * 1.85 + 0.75rem);
    --mushaf-line-height: min(
      calc(var(--mushaf-font-size, 5.3vw) * 1.85),
      calc(100cqh / 15.5),
      calc((100cqh - var(--page-banners) * var(--banner-height)) / var(--page-lines))
    );
    /* Only as tall as the lines need, so the head, text and page number centre as one block */
    flex: 0 1 max(
      calc(var(--mushaf-font-size, 5.3vw) * 1.85 * 15.5),
      calc(var(--mushaf-font-size, 5.3vw) * 1.85 * var(--page-lines) + var(--page-banners) * var(--banner-height))
    );
    min-height: 0;
  }

  .mushaf-page {
    justify-content: center;
    padding-top: calc(env(safe-area-inset-top) + 0.75rem);
  }

  .mushaf-page .mushaf-page-footer {
    margin-bottom: 0.75rem;
  }
}

/* A phone on its side: the paper runs under the notch, the lines keep clear of it */
@media (orientation: landscape) and (height <= 500px) and (width < 1024px) {
  .mushaf-page {
    padding-inline: env(safe-area-inset-left) env(safe-area-inset-right);
  }
}

/* Pages 1-2 (few lines): vertically centered */
.mushaf-page-content--centered {
  gap: 0;
}

.mushaf-page--compact .mushaf-page-footer {
  margin-bottom: 0.5rem;
}

.mushaf-page-loading {
  flex: 1;
  color: #0c0a09;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mushaf-page-footer {
  text-align: center;
  color: #94a3b8;
  padding-top: 0.75rem;
  margin-bottom: 30px;
  flex-shrink: 0;
  /* UthmanicHafs turns a digit run into an ayah-end ornament, so the page number uses Amiri */
  font-family: 'Amiri', serif;
  font-size: 1.05rem;
}

/* ── Surah Header Block ── */

.surah-header-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.15em 0;
  width: 100%;
}

/* The head scales with the page's own glyph size, so a big tablet page gets a big head.
   The two title fonts place their ink differently: per 100px a juz glyph spans about 72 above
   the baseline to 8 below, a surah glyph 74 above to 40 below. The sizes below give both the
   same ink height (~0.73 glyph sizes, small beside the text), and the juz glyph drops by the gap between their ink
   centres, so on a shared baseline the two read level */
/* A phone's glyphs are small, so its head stays a little larger than the tablet's */
@media (width < 768px), (orientation: landscape) and (height <= 500px) and (width < 1024px) {
  .mushaf-page {
    --running-head-phone: 1.1;
  }
}

.running-head-pill {
  display: inline-block;
  line-height: 1;
  color: var(--color-ink-soft);
}

.running-head-juz {
  font-family: "HeaderJuz", serif;
  font-size: calc(var(--mushaf-font-size, 5.3vw) * 0.91 * var(--running-head-scale, 1) * var(--running-head-phone, 1));
  transform: translateY(calc(var(--mushaf-font-size, 5.3vw) * 0.18 * var(--running-head-scale, 1) * var(--running-head-phone, 1)));
}

.running-head-surah {
  font-family: "SurahNameV4", sans-serif;
  font-size: calc(var(--mushaf-font-size, 5.3vw) * 0.64 * var(--running-head-scale, 1) * var(--running-head-phone, 1));
}

.surah-name-pill {
  font-family: "SurahNameV4", sans-serif;
  font-size: calc(var(--mushaf-font-size, 5.3vw) * 0.85);
  position: relative;
  z-index: 1;
  line-height: 1;
}

.bismillah-line {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0;
  padding: 0.05em 0;
  direction: rtl;
  text-align: center;
  font-size: var(--mushaf-font-size, 5.3vw);
}
</style>
