import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useMushafStore } from '~/stores/mushafStore'
import { computeHifzBlocks, type HifzBlock, type HifzEngine } from '~/utils/hifzBlocks'

export interface HifzBlockRef {
  id: string
  block: HifzBlock
}

// Words a hidden ayah keeps showing as a cue to start reciting it
const HINT_WORDS = 2

export const useHifzStore = defineStore('hifz', () => {
  const mushafStore = useMushafStore()

  const colorsCookie = useCookie<boolean>('hifz-colors', { default: () => false, maxAge: 60 * 60 * 24 * 365 })

  const isHifzColorEnabled = ref<boolean>(colorsCookie.value)
  const engineCookie = useCookie<HifzEngine>('hifz-engine', { default: () => 'balanced', maxAge: 60 * 60 * 24 * 365 })
  /** Which segmenting engine cuts the pages into blocks */
  const engine = ref<HifzEngine>(engineCookie.value === 'thirds' ? 'thirds' : 'balanced')
  /**
   * The recall test over the ayahs on screen, in reading order: every ayah from `hiddenFrom` on
   * is hidden. null when nothing is being tested.
   */
  const test = ref<{ slots: string[]; hiddenFrom: number; scoped?: boolean } | null>(null)
  /** During a guided session, the blocks being worked on; the rest of the page dims */
  const focusBlocks = ref<Set<string> | null>(null)
  // A guided session takes page taps on its scoped test, so it can record how each ayah went
  let scopedTapHandler: (() => void) | null = null
  // Picking a span to listen to (see hifzListenStore) takes page taps before any test does
  let pickHandler: ((page: number, verseKey: string) => void) | null = null
  /** The block whose translation card or sheet row is under the pointer, drawn a shade deeper on the page */
  const hoveredBlock = ref<string | null>(null)

  // A page's words never change once cached, so its blocks are worked out once per engine
  const blocksCache = new Map<string, { blocks: HifzBlock[]; byVerse: Map<string, HifzBlockRef>; hints: Set<string> }>()

  function pageBlocks(page: number) {
    const key = `${engine.value}:${page}`
    const cached = blocksCache.get(key)
    if (cached) return cached
    const words = mushafStore.pageWordsCache.get(page)
    if (!words?.length) return null
    const blocks = computeHifzBlocks(words, engine.value)
    const byVerse = new Map<string, HifzBlockRef>()
    for (const block of blocks) {
      const entry = { id: `${page}:${block.block_index}`, block }
      for (const key of block.ayah_keys) byVerse.set(key, entry)
    }
    const hints = new Set<string>()
    const taken = new Map<string, number>()
    for (const w of words) {
      if (w.char_type_name !== 'word' || !w.verse_key) continue
      const n = taken.get(w.verse_key) ?? 0
      if (n >= HINT_WORDS) continue
      taken.set(w.verse_key, n + 1)
      hints.add(`${w.verse_key}:${w.position}`)
    }
    const result = { blocks, byVerse, hints }
    blocksCache.set(key, result)
    return result
  }

  function getPageBlocks(page: number): HifzBlock[] {
    return pageBlocks(page)?.blocks ?? []
  }

  /** Keyed by page as well, since an ayah running across a page turn sits in a block on each page */
  function blockFor(page: number, verseKey: string | undefined): HifzBlockRef | null {
    if (!verseKey) return null
    return pageBlocks(page)?.byVerse.get(verseKey) ?? null
  }

  /** Every ayah on screen in reading order: the right-hand (odd) page of a spread comes first */
  function screenSlots() {
    const pages = mushafStore.spreadMode ? [...mushafStore.spreadPages] : [mushafStore.currentPage]
    return pages.flatMap(page => getPageBlocks(page).flatMap(b => b.ayah_keys.map(key => `${page}|${key}`)))
  }

  function slotIndex(page: number, verseKey: string) {
    return test.value?.slots.indexOf(`${page}|${verseKey}`) ?? -1
  }

  function startFrom(page: number, verseKey: string) {
    const slots = screenSlots()
    const from = slots.indexOf(`${page}|${verseKey}`)
    test.value = from < 0 ? null : { slots, hiddenFrom: from }
  }

  /**
   * A tap starts the test at the tapped ayah, hiding it and every ayah after it on screen.
   * Each tap on a hidden ayah then reveals the next one in order; a tap on an ayah already
   * shown starts over from there. Revealing the last ayah ends the test.
   */
  function tapAyah(page: number, verseKey: string) {
    if (pickHandler) {
      pickHandler(page, verseKey)
      return
    }
    const index = slotIndex(page, verseKey)
    if (test.value?.scoped) {
      if (index >= test.value.hiddenFrom) scopedTapHandler?.()
      return
    }
    // A guided session between tests (reading, summary) leaves the page text alone
    if (scopedTapHandler) return
    if (!test.value || index < 0 || index < test.value.hiddenFrom) {
      startFrom(page, verseKey)
      return
    }
    const revealed = test.value.slots[test.value.hiddenFrom]
    const hiddenFrom = test.value.hiddenFrom + 1
    test.value = hiddenFrom >= test.value.slots.length ? null : { ...test.value, hiddenFrom }
    // Reciting on past the active blocks ends them: the dim lifts so the rest of the page reads as open
    if (focusBlocks.value && revealed) {
      const [p, key] = revealed.split('|')
      const ref = blockFor(Number(p), key)
      if (ref && !focusBlocks.value.has(ref.id)) focusBlocks.value = null
    }
  }

  /**
   * Whether a word is hidden by the recall test. The next ayah to recall keeps its opening
   * words as a cue, and ayah-end numbers always show.
   */
  function isWordMasked(page: number, word: { verse_key?: string; position: number; char_type_name: string }) {
    if (!test.value || !word.verse_key || word.char_type_name === 'end') return false
    const index = slotIndex(page, word.verse_key)
    if (index < test.value.hiddenFrom) return false
    return !(index === test.value.hiddenFrom && !!pageBlocks(page)?.hints.has(`${word.verse_key}:${word.position}`))
  }

  /** How many of a block's ayahs are shown while the test reaches into it; null when it doesn't */
  function revealedCount(id: string) {
    if (!test.value) return null
    const [page, index] = id.split(':').map(Number)
    const block = getPageBlocks(page!).find(b => b.block_index === index)
    if (!block) return null
    const first = slotIndex(page!, block.ayah_keys[0]!)
    if (first < 0 || test.value.hiddenFrom >= first + block.ayah_keys.length) return null
    return Math.max(0, test.value.hiddenFrom - first)
  }

  /** The eye ends a test that has reached its block, and otherwise starts one at the block's first ayah */
  function pressEye(ref: HifzBlockRef) {
    if (revealedCount(ref.id) !== null) {
      clearTests()
      return
    }
    startFrom(Number(ref.id.split(':')[0]), ref.block.ayah_keys[0]!)
  }

  /** A test over the given ayahs only (as `page|verseKey`), for a guided session */
  function startScoped(slots: string[]) {
    test.value = slots.length ? { slots, hiddenFrom: 0, scoped: true } : null
  }

  /** Reveals the next hidden ayah; returns false once nothing is left hidden */
  function revealNext() {
    if (!test.value) return false
    const hiddenFrom = test.value.hiddenFrom + 1
    test.value = hiddenFrom >= test.value.slots.length ? null : { ...test.value, hiddenFrom }
    return test.value !== null
  }

  function setScopedTapHandler(handler: (() => void) | null) {
    scopedTapHandler = handler
  }

  function setPickHandler(handler: ((page: number, verseKey: string) => void) | null) {
    pickHandler = handler
  }

  function blockSlots(page: number, block: HifzBlock) {
    return block.ayah_keys.map(key => `${page}|${key}`)
  }

  function testAll() {
    const slots = screenSlots()
    test.value = slots.length ? { slots, hiddenFrom: 0 } : null
  }

  function clearTests() {
    test.value = null
  }

  function setEngine(next: HifzEngine) {
    if (next === engine.value) return
    clearTests()
    engine.value = next
    engineCookie.value = next
  }

  function setHifzColors(v: boolean) {
    isHifzColorEnabled.value = v
    colorsCookie.value = v
    if (!v) clearTests()
  }

  watch(() => mushafStore.currentPage, () => {
    clearTests()
    hoveredBlock.value = null
  })

  return {
    isHifzColorEnabled,
    engine,
    setEngine,
    test,
    hoveredBlock,
    getPageBlocks,
    blockFor,
    isWordMasked,
    revealedCount,
    tapAyah,
    focusBlocks,
    screenSlots,
    blockSlots,
    startScoped,
    revealNext,
    setScopedTapHandler,
    setPickHandler,
    pressEye,
    testAll,
    clearTests,
    setHifzColors,
  }
})
