<script setup lang="ts">
/**
 * MushafReader — full-width reader with fullscreen button.
 *
 * Keyboard: ArrowRight → prev page, ArrowLeft → next page (RTL).
 * In spread mode a page turn moves a whole two-page spread.
 */
import { computed, nextTick, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { flipPage, releaseDrag, sheetLayers, slideIn } from '~/composables/usePageFlip'
import { useSwipeTurn } from '~/composables/useSwipeTurn'
import { useShortLandscape } from '~/composables/useSpreadMode'
import { useMushafStore } from '~/stores/mushafStore'
import { useReaderSettingsStore } from '~/stores/readerSettingsStore'
import { useFontSettingsStore } from '~/stores/fontSettingsStore'
import { useHifzStore } from '~/stores/hifzStore'
import { useHifzGuideStore } from '~/stores/hifzGuideStore'
import { SELECTED_VERSE_KEY } from '~/composables/selectedVerse'
import {
  toggleFullscreen as toggleFullscreenHelper,
  getFullscreenElement,
} from '~/helpers/fullscreen'

interface Props {
  isFontLoaded: (pageNumber: number) => boolean
  uiVisible?: boolean
  spread?: boolean
  /** Blocks keyboard and swipe page turns (e.g. while the translation sheet is open) */
  navLocked?: boolean
  /** Fades the Mushaf spread out so the `sheet` slot's layer shows on the same paper */
  layerHidden?: boolean
  /** Single page with the translation pane beside it instead of the bottom sheet */
  pane?: boolean
  paneTranslation?: boolean
  /** The index takes the space right of the sheet, so the sheet gives way to it */
  indexOpen?: boolean
  /** Whether a page-edge click can turn on or back; the page knows, since the book layer has its own limits */
  canNext?: boolean
  canPrev?: boolean
  /** The ayah open in the page's ayah card, highlighted on the page like a tapped verse */
  selectedVerse?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  uiVisible: true,
  spread: false,
  pane: false,
  paneTranslation: true,
  navLocked: false,
  layerHidden: false,
  indexOpen: false,
  canNext: true,
  canPrev: true,
  selectedVerse: null,
})

const emit = defineEmits<{ openTranslation: [verseKey: string]; edgeTurn: [direction: 'next' | 'prev'] }>()

const mushafStore = useMushafStore()
const readerSettings = useReaderSettingsStore()
const hifz = useHifzStore()
const guide = useHifzGuideStore()

const currentPage = computed(() => mushafStore.currentPage)
const hasPrev = computed(() => mushafStore.hasPrevPage)
const hasNext = computed(() => mushafStore.hasNextPage)
const rightPage = computed(() => mushafStore.spreadPages[0])
const leftPage = computed(() => mushafStore.spreadPages[1])
const showColumns = computed(() => readerSettings.showPageTranslation)

// Selecting only means something while a translation column is there to scroll to it
const columnVisible = computed(() => (props.spread ? showColumns.value : props.pane && props.paneTranslation))

// Tapping the selected verse again clears it
const focusedVerse = ref<{ key: string } | null>(null)
function focusVerse(key: string) {
  if (!columnVisible.value) return
  focusedVerse.value = focusedVerse.value?.key === key ? null : { key }
}
watch([currentPage, columnVisible, () => props.layerHidden, () => hifz.test], () => {
  focusedVerse.value = null
})
provide(SELECTED_VERSE_KEY, computed(() => props.selectedVerse ?? focusedVerse.value?.key ?? null))
const fontSettings = useFontSettingsStore()

// Each layer keeps one width, so a mode switch only resizes the paper and
// crossfades the ink; neither layer re-lays itself out, not even for the index. The book is two
// 820px pages and the spine, scaled with the font size setting like everything in it.
// The Mushaf spread is as wide as its two pages, which follow the screen height,
// plus the translation columns at their 460px cap.
const INDEX_WIDTH = 284
const SPINE_WIDTH = 28
const COLUMN_MAX_WIDTH = 460
// Outer margin so a full-width column's text doesn't run to the paper's edge
const SHEET_MARGIN = 16
const pageSlotWidth = ref(0)
// A spread page's tabs stand on its outer edge, just outside its glyphs in the slot's breathing room and
// the margin beyond it, so they don't cover where the lines start and end
// A single page's outer side, for its bookmark button and tabs: odd pages are right-hand pages in a
// printed Mushaf, even pages left
const outerEdge = computed<'left' | 'right'>(() => (currentPage.value % 2 ? 'right' : 'left'))
const SPREAD_RIBBON_INSET = 'calc(20px - var(--ribbon-w))'
const mushafWidth = computed(() => {
  if (!pageSlotWidth.value) return 'var(--spread-avail)'
  const natural = 2 * (pageSlotWidth.value + SHEET_MARGIN) + SPINE_WIDTH + (showColumns.value ? 2 * COLUMN_MAX_WIDTH : 0)
  return `min(${natural}px, var(--spread-avail))`
})
const spreadVars = computed(() => ({
  // The book's sizes are drawn for 16px translation; at the default size (3) it reads at 14px
  '--book-scale': (14 / 16) * (1 + (fontSettings.fontScale - 3) * 0.12),
  '--spread-avail': '100cqw',
  '--book-width': `min(calc(var(--book-scale) * 1640px + ${SPINE_WIDTH}px), var(--spread-avail))`,
}))
const sheetWidth = computed(() => (props.layerHidden ? 'var(--book-width)' : mushafWidth.value))

// The index never resizes the sheet. The sheet slides left just far enough to clear
// it; where the screen is too narrow, the left page runs off the edge and fades out.
const spreadEl = ref<HTMLElement | null>(null)
const sheetEl = ref<HTMLElement | null>(null)
const spreadInner = ref(0)
const spreadPadding = ref(0)
const sheetPx = ref(0)
const FADE_WIDTH = 200
let sizeObserver: ResizeObserver | null = null

function measureSpread() {
  const el = spreadEl.value
  if (!el) return
  const style = getComputedStyle(el)
  spreadPadding.value = parseFloat(style.paddingLeft)
  spreadInner.value = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  sheetPx.value = sheetEl.value?.offsetWidth ?? 0
}

watch([spreadEl, sheetEl], ([spread, sheet], [oldSpread, oldSheet]) => {
  sizeObserver ??= new ResizeObserver(measureSpread)
  if (oldSpread) sizeObserver.unobserve(oldSpread)
  if (oldSheet) sizeObserver.unobserve(oldSheet)
  if (spread) sizeObserver.observe(spread)
  if (sheet) sizeObserver.observe(sheet)
  measureSpread()
})

const sheetShift = computed(() => {
  if (!props.indexOpen || !sheetPx.value) return 0
  return Math.max(0, INDEX_WIDTH - (spreadInner.value - sheetPx.value) / 2)
})
// How far the sheet's right edge passes the spread's right padding
const sheetOverflow = computed(() => Math.max(0, sheetShift.value - (spreadInner.value - sheetPx.value) / 2))
const sheetStyle = computed(() => {
  const style: Record<string, string> = { width: sheetWidth.value, transform: `translateX(${sheetShift.value}px)` }
  if (sheetOverflow.value > 0) {
    const start = sheetOverflow.value
    style.maskImage = `linear-gradient(to left, transparent ${start}px, #000 ${start + FADE_WIDTH}px)`
  }
  return style
})
// Each edge zone reaches from just inside the paper out across the margin, up to
// EDGE_REACH, so on a full-width sheet it runs to the screen edge. The inside part
// stays under the translation column's 18px text inset.
const EDGE_INSIDE = 12
const EDGE_REACH = 96
const edgeWidth = computed(() => {
  const gutter = spreadPadding.value + (spreadInner.value - sheetPx.value) / 2
  return Math.min(Math.max(gutter - sheetShift.value, 0), EDGE_REACH) + EDGE_INSIDE
})

// Odd pages are the right page of a spread, even pages the left
const paneSide = computed(() => (currentPage.value % 2 === 1 ? 'right' : 'left'))
const spineSide = computed(() => (paneSide.value === 'right' ? 'left' : 'right'))

// Without its pane a tablet page has no column to highlight, so a tap opens the ayah card as on phones
function paneWordClick(key: string) {
  if (props.paneTranslation) focusVerse(key)
  else emit('openTranslation', key)
}

// The single page in the pane and phone layouts; the spread's layers are found in the sheet
const pageEl = ref<HTMLElement | null>(null)
// Set by the ayah card so the open ayah stays above it
const ayahCardShift = useState<number>('ayah-card-page-shift', () => 0)

// Phones: the glyphs follow the screen width, which on most phones makes the page taller than the
// screen. Cap the glyph size (mushaf-scales.css reads --phone-fit-font) so the whole page fits the
// height without scrolling. The page's height is (glyph size × a fixed ratio) + fixed padding, so one
// measurement gives the size that fits. A phone on its side has too little height for that: its page
// keeps the width-sized glyphs and scrolls.
const PHONE_FIXED_PX = 40
const phoneFitFont = ref<number | null>(null)
const shortLandscape = useShortLandscape()
// The wrapper height the cap was measured for
let fitRoom = 0
let phoneObserver: ResizeObserver | null = null

function fitPhonePage() {
  const wrap = pageEl.value
  if (props.spread || props.pane || shortLandscape.value || !wrap) {
    phoneFitFont.value = null
    fitRoom = 0
    return
  }
  // A capped page that fits is stretched to the wrapper, so it measures as exactly fitting and would never
  // grow back after a short moment (a rotation, the block picker). Each new height measures from the uncapped size
  if (wrap.clientHeight !== fitRoom) {
    fitRoom = wrap.clientHeight
    if (phoneFitFont.value !== null) {
      phoneFitFont.value = null
      nextTick(fitPhonePage)
      return
    }
  }
  const page = wrap.querySelector<HTMLElement>('.mushaf-page')
  const line = wrap.querySelector<HTMLElement>('.mushaf-line')
  if (!page || !line) return
  const font = parseFloat(getComputedStyle(line).fontSize)
  const height = page.getBoundingClientRect().height
  if (!font || height <= PHONE_FIXED_PX) return
  // Uncapped and already fitting: nothing to cap
  if (phoneFitFont.value === null && height <= wrap.clientHeight + 0.5) return
  const fit = (font * (wrap.clientHeight - PHONE_FIXED_PX)) / (height - PHONE_FIXED_PX)
  if (phoneFitFont.value === null || Math.abs(fit - phoneFitFont.value) > 0.5) phoneFitFont.value = Math.floor(fit * 4) / 4
  // Still a pixel or two over after rounding: step down until it fits
  else if (height > wrap.clientHeight + 0.5) phoneFitFont.value -= 0.25
}

watch(pageEl, (el, old) => {
  phoneObserver ??= new ResizeObserver(() => requestAnimationFrame(fitPhonePage))
  if (old) phoneObserver.disconnect()
  phoneFitFont.value = null
  fitRoom = 0
  if (!el) return
  phoneObserver.observe(el)
  const page = el.querySelector('.mushaf-page')
  if (page) phoneObserver.observe(page)
})

function turn(direction: 'next' | 'prev') {
  const go = () => (direction === 'next' ? mushafStore.nextPage() : mushafStore.prevPage())
  if (props.spread) {
    flipPage(direction, go)
    return
  }
  releaseDrag()
  go()
  nextTick(() => {
    if (pageEl.value) slideIn([pageEl.value], direction)
  })
}

function handleKeydown(e: KeyboardEvent) {
  if (props.navLocked || e.metaKey || e.ctrlKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
  if (e.key === 'Escape' && hifz.test && !props.layerHidden && !guide.active) {
    e.preventDefault()
    hifz.clearTests()
  }
  else if (e.key === 'ArrowRight') {
    e.preventDefault()
    turn('prev')
  }
  else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    turn('next')
  }
}

const swipe = useSwipeTurn({
  enabled: () => !props.navLocked,
  canTurn: direction => (direction === 'next' ? hasNext.value : hasPrev.value),
  layers: () => (props.spread ? sheetLayers() : pageEl.value ? [pageEl.value] : []),
  turn,
})

const isFullscreen = ref(false)
// Desktop and tablet browsers only: on a phone it covers the page corner (and iPhone has no fullscreen
// for pages), and the installed app has no browser bars to hide
const canFullscreen = ref(false)

async function toggleFullscreen() {
  try {
    await toggleFullscreenHelper()
    isFullscreen.value = !!getFullscreenElement()
  }
  catch (err) {
    console.error(err)
  }
}

function handleFullscreenChange() {
  isFullscreen.value = !!getFullscreenElement()
}

const mounted = ref(false)

onMounted(() => {
  mounted.value = true
  canFullscreen.value = (document.fullscreenEnabled || 'webkitFullscreenEnabled' in document)
    && window.matchMedia('(hover: hover) and (pointer: fine), (min-width: 600px) and (min-height: 600px)').matches
    && !window.matchMedia('(display-mode: standalone)').matches
  window.addEventListener('keydown', handleKeydown)
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
  document.addEventListener('mozfullscreenchange', handleFullscreenChange)
  document.addEventListener('MSFullscreenChange', handleFullscreenChange)
})

onUnmounted(() => {
  sizeObserver?.disconnect()
  phoneObserver?.disconnect()
  window.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
  document.removeEventListener('mozfullscreenchange', handleFullscreenChange)
  document.removeEventListener('MSFullscreenChange', handleFullscreenChange)
})
</script>

<template>
  <!-- Sideways drags turn pages, so the browser keeps only vertical scrolling and pinch zoom here -->
  <div
    class="relative flex flex-1 flex-col [touch-action:pan-y_pinch-zoom]"
    :class="spread ? 'overflow-hidden' : 'overflow-x-hidden overflow-y-auto'"
    @touchstart.passive="swipe.onTouchStart"
  >
    <!-- Before hydration the viewport is unknown to JS; CSS picks two pages or one -->
    <template v-if="!mounted">
      <div class="relative hidden min-h-0 flex-1 px-6 pt-4 pb-4 spread:flex">
        <div class="paper-surface book-sheet flex min-w-0 flex-1 text-ink">
          <div class="flex flex-[1_1_0] items-center justify-center"><InkSpinner /></div>
          <div aria-hidden="true" class="book-spine w-7 shrink-0" />
          <div class="flex flex-[1_1_0] items-center justify-center"><InkSpinner /></div>
        </div>
        <div aria-hidden="true" class="book-spine-foot absolute bottom-[7px] left-1/2 h-[9px] w-7 -translate-x-1/2" />
      </div>
      <div class="paper-surface flex flex-1 items-center justify-center text-ink spread:hidden md:m-2 md:rounded-[4px] md:shadow-paper">
        <InkSpinner />
      </div>
    </template>

    <!-- Spread: [left translation] [left page] [fold] [right page] [right translation] -->
    <!-- One sheet and one spine for both layers, so switching to the book layer only crossfades the ink -->
    <div
      v-else-if="spread"
      ref="spreadEl"
      class="relative flex min-h-0 flex-1 justify-center px-6 pt-7 pb-4 [container-type:inline-size] [@media(pointer:coarse)]:pt-8"
      :style="spreadVars"
    >
      <div
        ref="sheetEl"
        class="relative z-10 shrink-0 transition-[width,transform] duration-300 ease-out motion-reduce:transition-none"
        :style="sheetStyle"
      >
        <!-- Bookmark tabs stand on the paper's top edge, outside it; each page's PageRibbon fills its half -->
        <div id="page-tabs-left" class="pointer-events-none absolute right-1/2 bottom-full left-0 flex justify-end pr-12 pl-6" />
        <div id="page-tabs-right" class="pointer-events-none absolute bottom-full left-1/2 right-0 flex justify-start pr-6 pl-12" />
        <!-- Named only while a page turns: a named layer is drawn above the rest of the page, so on a theme change it would cover an open modal -->
        <div class="paper-surface book-sheet relative h-full overflow-hidden in-data-flip:[view-transition-name:book-spread]">
          <div
            class="absolute inset-y-0 left-1/2 flex -translate-x-1/2 justify-center transition-[opacity,visibility] duration-300 ease-out motion-reduce:transition-none"
            :class="layerHidden ? 'invisible opacity-0' : ''"
            :style="{ width: 'var(--spread-avail)' }"
            :inert="layerHidden || undefined"
          >
            <div class="flex min-w-0 flex-[1_1_0] justify-end">
              <MushafPageTranslationColumn v-if="showColumns" :page="leftPage" side="left" :focused-verse="focusedVerse" />
              <MushafFittedPage :page-number="leftPage" :is-font-loaded="isFontLoaded" eye-side="left" ribbon-side="left" ribbon-stack="ahead" :ribbon-tabs-to="layerHidden ? undefined : '#page-tabs-left'" :ribbon-inset="SPREAD_RIBBON_INSET" :ribbon-tour="!layerHidden" @slot-width="pageSlotWidth = $event" @word-click="focusVerse" />
            </div>
            <div aria-hidden="true" class="w-7 shrink-0" />
            <div class="flex min-w-0 flex-[1_1_0] justify-start">
              <MushafFittedPage :page-number="rightPage" :is-font-loaded="isFontLoaded" ribbon-side="right" ribbon-stack="behind" :ribbon-tabs-to="layerHidden ? undefined : '#page-tabs-right'" :ribbon-inset="SPREAD_RIBBON_INSET" data-tour="page" @word-click="focusVerse" />
              <MushafPageTranslationColumn v-if="showColumns" :page="rightPage" side="right" :focused-verse="focusedVerse" />
            </div>
          </div>
          <slot name="sheet" />
          <div aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 w-7 -translate-x-1/2">
            <div class="book-spine h-full" />
          </div>
        </div>
        <div aria-hidden="true" class="book-spine-foot absolute -bottom-[9px] left-1/2 h-[9px] w-7 -translate-x-1/2" />
        <MushafPageEdge
          side="left"
          :disabled="!canNext"
          data-tour="edge"
          :style="indexOpen ? { left: '0px', width: `${EDGE_INSIDE}px` } : { left: `${EDGE_INSIDE - edgeWidth}px`, width: `${edgeWidth}px` }"
          @turn="emit('edgeTurn', $event)"
        />
        <MushafPageEdge
          side="right"
          :disabled="!canPrev"
          :style="{ right: `${EDGE_INSIDE - edgeWidth}px`, width: `${edgeWidth}px` }"
          @turn="emit('edgeTurn', $event)"
        />
      </div>
      <!-- Under the sheet, so the sheet uncovers it as it slides aside rather than the list showing through.
           Clipped, not hidden: scrollIntoView can scroll a hidden box and push the tabs out of sight -->
      <div
        class="absolute top-4 bottom-4 left-6 z-0 overflow-clip pr-6"
        :class="indexOpen ? '' : 'pointer-events-none'"
        :style="{ width: `${INDEX_WIDTH}px` }"
      >
        <slot name="aside" />
      </div>
    </div>

    <!-- Portrait tablets: one full-bleed page, with the translation pane on the side the page has in the spread -->
    <div v-else-if="pane" class="relative flex min-h-0 flex-1 pt-7 [@media(pointer:coarse)]:pt-8">
      <div ref="pageEl" class="paper-surface relative flex min-w-0 flex-1 justify-center overflow-hidden">
        <div aria-hidden="true" class="page-curve" :class="`page-curve--${spineSide}`" />
        <MushafPageTranslationColumn v-if="paneTranslation && paneSide === 'left'" :page="currentPage" side="left" :focused-verse="focusedVerse" />
        <MushafFittedPage
          :page-number="currentPage"
          :is-font-loaded="isFontLoaded"
          :fill="!paneTranslation"
          :eye-side="paneSide"
          :ribbon-side="outerEdge"
          ribbon-tabs-to="#page-tabs-single"
          ribbon-tour
          data-tour="page"
          @word-click="paneWordClick"
        />
        <MushafPageTranslationColumn v-if="paneTranslation && paneSide === 'right'" :page="currentPage" side="right" :focused-verse="focusedVerse" />
      </div>
      <!-- Bookmark tabs stand on the paper's top edge as on the spread, toward the page's outer side -->
      <div
        id="page-tabs-single"
        class="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-7 items-end px-12 [@media(pointer:coarse)]:h-8"
        :class="outerEdge === 'right' ? 'justify-end' : 'justify-start'"
      />
      <MushafPageEdge side="left" :disabled="!canNext" data-tour="edge" class="inset-y-0 left-0 w-9" @turn="emit('edgeTurn', $event)" />
      <MushafPageEdge side="right" :disabled="!canPrev" class="inset-y-0 right-0 w-9" @turn="emit('edgeTurn', $event)" />
    </div>

    <!-- Phones: single page on full-bleed paper; tapping an ayah opens its card -->
    <div
      v-else
      ref="pageEl"
      class="mushaf-page-wrapper relative"
      :style="phoneFitFont ? { '--phone-fit-font': `${phoneFitFont}px` } : undefined"
    >
      <MushafPageView
        :page-number="currentPage"
        :is-font-loaded="isFontLoaded"
        sheet
        :eye-side="paneSide"
        data-tour="page"
        class="transition-[translate] duration-300 ease-out motion-reduce:transition-none"
        :style="ayahCardShift ? { translate: `0 ${-ayahCardShift}px` } : undefined"
        @word-click="emit('openTranslation', $event)"
      >
        <!-- The page runs under the bottom nav by a few pixels; the tail stops short so its notch shows -->
        <ReadingPageRibbon :page="currentPage" side="left" mode="mushaf" tour inset="calc(var(--ribbon-w) * 0.7 + env(safe-area-inset-left))" class="bottom-2!" />
      </MushafPageView>
      <div aria-hidden="true" class="page-curve" :class="`page-curve--${spineSide}`" />
      <MushafPageEdge side="left" :disabled="!canNext" data-tour="edge" class="left-0 w-8" @turn="emit('edgeTurn', $event)" />
      <MushafPageEdge side="right" :disabled="!canPrev" class="right-0 w-8" @turn="emit('edgeTurn', $event)" />
    </div>

    <!-- One tap out of a recall test, however much of the screen it has hidden -->
    <Transition
      enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="-translate-y-2 opacity-0"
      leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="-translate-y-2 opacity-0"
    >
      <div v-if="hifz.test && !layerHidden && !guide.active" class="pointer-events-none fixed inset-x-0 top-[calc(var(--reader-top,0px)_+_12px)] z-30 flex justify-center">
        <button
          type="button"
          class="pointer-events-auto flex h-10 cursor-pointer items-center gap-2 rounded-full bg-paper-pill pr-4 pl-3 text-sm font-medium text-ink shadow-menu hover:bg-paper-tint"
          @click="hifz.clearTests()"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-sage-600"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
          ออกจากโหมดทดสอบความจำ
          <kbd class="ml-0.5 hidden rounded-md bg-paper-tint px-1.5 py-0.5 font-sans text-[11px] font-medium text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:inline">Esc</kbd>
        </button>
      </div>
    </Transition>

    <!-- Fullscreen button — bottom right -->
    <div v-if="canFullscreen" class="nav-overlay" :class="{ 'nav-overlay--hidden': !uiVisible }">
      <button
        :aria-label="isFullscreen ? 'ออกจากเต็มจอ' : 'เต็มจอ'"
        class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] bg-paper-pill text-ink-icon shadow-pill"
        @click="toggleFullscreen"
      >
        <svg
          v-if="!isFullscreen"
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M8 3H5a2 2 0 0 0-2 2v3" />
          <path d="M16 3h3a2 2 0 0 1 2 2v3" />
          <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.mushaf-page-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  container-type: size;
}

/* A phone on its side: the page runs past the screen and the reader scrolls, so the wrapper grows with it */
@media (orientation: landscape) and (height <= 500px) and (width < 1024px) {
  .mushaf-page-wrapper {
    min-height: auto;
    container-type: normal;
    /* The page keeps clear of the notch on both sides (MushafPageView), so the default glyph sizes
       (mushaf-scales.css) follow the width left between the insets, not the whole screen */
    --safe-vw: calc((100vw - env(safe-area-inset-left) - env(safe-area-inset-right)) / 100);
  }
}

/* ── Overlay Nav ── */
.nav-overlay {
  position: fixed;
  bottom: calc(1.25rem + var(--reader-nav, 0px));
  right: calc(1.25rem + env(safe-area-inset-right));
  display: flex;
  flex-direction: column;
  z-index: 20;
  transition:
    opacity 0.3s ease,
    visibility 0.3s ease;
}

.nav-overlay--hidden {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
</style>
