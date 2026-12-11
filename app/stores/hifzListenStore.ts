import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useHifzStore } from '~/stores/hifzStore'
import { useHifzGuideStore } from '~/stores/hifzGuideStore'
import { useMushafStore } from '~/stores/mushafStore'
import { useRecitationStore, type LoopRange } from '~/stores/recitationStore'

/**
 * Pick mode for looping the recitation over colour blocks: taps on the page pick an unbroken
 * span of blocks across the pages on screen, and the player then repeats the span's ayahs.
 */
export const useHifzListenStore = defineStore('hifzListen', () => {
  const hifz = useHifzStore()
  const guide = useHifzGuideStore()
  const mushafStore = useMushafStore()
  const recitation = useRecitationStore()

  const active = ref(false)
  const pages = ref<number[]>([])
  /** The picked blocks as indexes into `flat` */
  const span = ref<{ lo: number, hi: number } | null>(null)
  // The span being looped after listening: its range, and the highlight kept on it
  let following: LoopRange | null = null
  let ownFocus: Set<string> | null = null

  // Blocks of the pages on screen in reading order (the spread lists its right page first)
  const flat = computed(() =>
    pages.value.flatMap(page => hifz.getPageBlocks(page).map(block => ({ id: `${page}:${block.block_index}`, page, block }))),
  )

  const range = computed<LoopRange | null>(() => {
    if (!span.value) return null
    const first = flat.value[span.value.lo]
    const last = flat.value[span.value.hi]
    if (!first || !last) return null
    return { start: first.block.ayah_keys[0]!, end: last.block.ayah_keys[last.block.ayah_keys.length - 1]! }
  })
  const pickedCount = computed(() => (span.value ? span.value.hi - span.value.lo + 1 : 0))

  function setFocus(ids: string[] | null) {
    ownFocus = ids?.length ? new Set(ids) : null
    hifz.focusBlocks = ownFocus
  }

  // The guide also writes focusBlocks, so only a highlight this store set is taken back
  function clearFocus() {
    if (ownFocus && hifz.focusBlocks === ownFocus) hifz.focusBlocks = null
    ownFocus = null
  }

  function syncFocus() {
    setFocus(span.value ? flat.value.slice(span.value.lo, span.value.hi + 1).map(b => b.id) : null)
  }

  function stopFollowing() {
    following = null
    clearFocus()
  }

  function exitPick() {
    active.value = false
    span.value = null
    hifz.setPickHandler(null)
  }

  function cancel() {
    exitPick()
    stopFollowing()
  }

  function start(onScreen: number[]) {
    if (guide.active) guide.end()
    stopFollowing()
    if (!hifz.isHifzColorEnabled) hifz.setHifzColors(true)
    hifz.clearTests()
    pages.value = [...onScreen].sort((a, b) => a - b)
    span.value = null
    active.value = true
    hifz.setPickHandler(tap)
  }

  // The picked blocks stay one unbroken span: a tap outside grows it, on an end shrinks it,
  // and in the middle cuts it down to that block
  function tap(page: number, verseKey: string) {
    const ref = hifz.blockFor(page, verseKey)
    const i = ref ? flat.value.findIndex(b => b.id === ref.id) : -1
    if (i < 0) return
    const cur = span.value
    if (!cur) span.value = { lo: i, hi: i }
    else if (i < cur.lo || i > cur.hi) span.value = { lo: Math.min(cur.lo, i), hi: Math.max(cur.hi, i) }
    else if (cur.lo === cur.hi) span.value = null
    else if (i === cur.lo) span.value = { lo: cur.lo + 1, hi: cur.hi }
    else if (i === cur.hi) span.value = { lo: cur.lo, hi: cur.hi - 1 }
    else span.value = { lo: i, hi: i }
    syncFocus()
  }

  function pickAll() {
    span.value = flat.value.length ? { lo: 0, hi: flat.value.length - 1 } : null
    syncFocus()
  }

  // Called from the button's click so the audio starts inside the tap (iOS)
  function listen() {
    const picked = range.value
    if (!picked) return
    const ids = flat.value.slice(span.value!.lo, span.value!.hi + 1).map(b => b.id)
    recitation.playRange(picked, recitation.rangeCount)
    exitPick()
    const loop = recitation.loopRange
    if (recitation.loopMode === 'range' && loop?.start === picked.start && loop.end === picked.end) {
      following = picked
      setFocus(ids)
    }
    else {
      stopFollowing()
    }
  }

  // The highlight lasts only while the player loops that very range
  watch(() => [recitation.loopMode, recitation.loopRange] as const, ([mode, loop]) => {
    if (following && (mode !== 'range' || loop?.start !== following.start || loop.end !== following.end)) stopFollowing()
  })
  watch(() => guide.active, (on) => {
    if (on) cancel()
  })
  watch(() => hifz.test, (test) => {
    if (test && following) stopFollowing()
  })
  watch(() => hifz.isHifzColorEnabled, (on) => {
    if (!on) cancel()
  })
  watch(() => mushafStore.currentPage, cancel)

  return { active, span, range, pickedCount, start, cancel, pickAll, listen }
})
