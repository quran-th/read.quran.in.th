<script setup lang="ts">
/**
 * MushafFittedPage — one page of a spread inside its slot.
 *
 * From 768px up the page width follows its container's HEIGHT (cqh units), so a
 * slot narrower than that width would clip the page. The inner container is
 * given an explicit height of min(slotHeight, slotWidth / lineWidthCqh) so the
 * whole page always fits the slot.
 *
 * `fill` is for a lone page with spare width (portrait tablet, pane hidden): the
 * glyphs grow toward the slot width and the lines close up to make room.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useFontSettingsStore } from '~/stores/fontSettingsStore'

interface Props {
  pageNumber: number
  isFontLoaded: (pageNumber: number) => boolean
  fill?: boolean
  eyeSide?: 'left' | 'right'
  /** The page's outer top corner, where its bookmark ribbon hangs */
  ribbonSide?: 'left' | 'right'
  /** The page the reader tour points at for bookmarks */
  ribbonTour?: boolean
  ribbonInset?: string
  /** On a spread: which bookmarks this page's tabs show, see PageRibbon */
  ribbonStack?: 'ahead' | 'behind'
  /** The strip above the paper that holds this page's bookmark tabs */
  ribbonTabsTo?: string
  ribbonTabsEdge?: 'top' | 'left' | 'right'
}

const props = withDefaults(defineProps<Props>(), { fill: false, eyeSide: 'right', ribbonSide: 'left', ribbonTour: false, ribbonInset: undefined, ribbonStack: undefined, ribbonTabsTo: undefined, ribbonTabsEdge: undefined })
// The slot's full-height width, so the spread can size its sheet to the pages it holds
const emit = defineEmits<{ slotWidth: [width: number]; wordClick: [verseKey: string] }>()

const { fontScale } = storeToRefs(useFontSettingsStore())

const slot = ref<HTMLElement | null>(null)
const container = ref<HTMLElement | null>(null)
const fittedHeight = ref(0)
const maxSlotWidth = ref(0)
const fillVars = ref<Record<string, string> | null>(null)
const SLOT_BREATHING_ROOM = 24
// The running head sits above the page and is sized from its glyphs (MushafPageView):
// 0.86 glyph heights tall, with 8px clear above it. Its gap off the text grows with the glyphs,
// since big tablet glyphs carry marks that reach up toward the head
const HEAD_RATIO = 0.86
const HEAD_CLEAR = 8
const HEAD_GAP_RATIO = 0.25
const MIN_HEAD_GAP = 4
const headGap = ref(MIN_HEAD_GAP)
// A filling page's glyphs grow large; its head stays smaller so the titles don't crowd the text
const FILL_HEAD_SCALE = 0.9
const headRoom = ref(28)
// Tightest line pitch, as a multiple of the glyph size, before stacked marks crowd the next line
const MIN_LINE_PITCH = 1.75

/** The scale class's sizes in cqh, read before any fill override replaces them */
let scale: { font: number; line: number; width: number } | null = null

function readScale(pageEl: HTMLElement) {
  const style = getComputedStyle(pageEl)
  const cqh = (name: string) => parseFloat(style.getPropertyValue(name))
  const read = { font: cqh('--mushaf-font-size'), line: cqh('--mushaf-line-height'), width: cqh('--mushaf-line-width') }
  return read.font && read.line && read.width ? read : null
}

// The scale's line pitch stays as the height budget per line; the glyphs take
// whatever the width allows up to MIN_LINE_PITCH of that pitch
function growToWidth(width: number, height: number) {
  if (!scale) return null
  const pitch = (height * scale.line) / 100
  const font = Math.min((width * scale.font) / scale.width, pitch / MIN_LINE_PITCH)
  if (font <= (height * scale.font) / 100) return null
  return {
    '--mushaf-font-size': `${font}px`,
    '--mushaf-line-height': `${pitch}px`,
    '--mushaf-line-width': `${(font * scale.width) / scale.font}px`,
  }
}

function fit() {
  const slotEl = slot.value
  const pageEl = container.value?.querySelector<HTMLElement>('.mushaf-page')
  if (!slotEl || !pageEl) return
  scale ??= readScale(pageEl)
  if (!scale) return
  const style = getComputedStyle(slotEl)
  const available = slotEl.clientHeight - parseFloat(style.paddingBottom)
  // Largest glyph size this slot can give the page: a fitted page follows its height,
  // a filling page may grow up to its line pitch
  const glyph = props.fill ? (available * scale.line) / 100 / MIN_LINE_PITCH : (available * scale.font) / 100
  headGap.value = Math.max(MIN_HEAD_GAP, Math.round(glyph * HEAD_GAP_RATIO))
  headRoom.value = Math.ceil(glyph * HEAD_RATIO * (props.fill ? FILL_HEAD_SCALE : 1)) + headGap.value + HEAD_CLEAR
  const innerHeight = available - headRoom.value
  fittedHeight.value = Math.floor(Math.min(innerHeight, (slotEl.clientWidth * 100) / scale.width))
  // Pages claim their full-height width first; only the width left over goes to the translation columns
  maxSlotWidth.value = Math.ceil((innerHeight * scale.width) / 100) + SLOT_BREATHING_ROOM
  fillVars.value = props.fill ? growToWidth(slotEl.clientWidth - SLOT_BREATHING_ROOM, innerHeight) : null
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (!slot.value) return
  resizeObserver = new ResizeObserver(fit)
  resizeObserver.observe(slot.value)
  fit()
})

onBeforeUnmount(() => resizeObserver?.disconnect())

watch(fontScale, async () => {
  scale = null
  fillVars.value = null
  await nextTick()
  fit()
})

watch(maxSlotWidth, width => emit('slotWidth', width))

watch(() => props.fill, async () => {
  await nextTick()
  fit()
})
</script>

<template>
  <div
    ref="slot"
    class="relative flex min-w-0 items-center justify-center pb-2"
    :style="{ flex: fill ? '1 1 0' : maxSlotWidth ? `0 1 ${maxSlotWidth}px` : '1 1 0', paddingTop: `${headRoom}px` }"
  >
    <div
      ref="container"
      class="flex w-full flex-col [container-type:size]"
      :class="{ 'opacity-0': !fittedHeight }"
      :style="{ height: `${fittedHeight}px` }"
    >
      <MushafPageView :page-number="pageNumber" :is-font-loaded="isFontLoaded" :style="{ ...(fill ? { ...fillVars, '--running-head-scale': FILL_HEAD_SCALE } : {}), '--running-head-gap': `${headGap}px` }" :eye-side="eyeSide" compact @word-click="emit('wordClick', $event)" />
    </div>
    <ReadingPageRibbon :page="pageNumber" :side="ribbonSide" mode="mushaf" :tour="ribbonTour" :inset="ribbonInset" :stack="ribbonStack" :tabs-to="ribbonTabsTo" :tabs-edge="ribbonTabsEdge" />
  </div>
</template>
