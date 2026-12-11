import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useHifzStore } from '~/stores/hifzStore'
import { useMushafStore } from '~/stores/mushafStore'
import { useLibraryStore } from '~/stores/libraryStore'
import { useRecitationStore, type LoopMode, type LoopRange, type TranslationAudioSetting } from '~/stores/recitationStore'
import type { HifzBlock } from '~/utils/hifzBlocks'

/**
 * A guided memorising session that walks the reader through one page, one colour block at a
 * time, to show how the reciting helper works:
 *   read  — read (or listen to) the block again and again
 *   recall — recite it with the text hidden, revealing one ayah at a time and marking each
 *            as remembered or looked at; looked-at ayahs get one more round
 *   link  — from the second block on, recite every block so far, to join them up
 * then a summary that suggests how to keep reviewing the page.
 */
export type GuideStep = 'read' | 'recall' | 'link' | 'done'

export const REVIEW_DAYS = 7
export const REVIEWS_PER_DAY = 5

interface GuideBlock {
  id: string
  page: number
  block: HifzBlock
}

export const useHifzGuideStore = defineStore('hifzGuide', () => {
  const hifz = useHifzStore()
  const mushafStore = useMushafStore()
  const recitation = useRecitationStore()
  const library = useLibraryStore()

  const active = ref(false)
  const blocks = ref<GuideBlock[]>([])
  const index = ref(0)
  const step = ref<GuideStep>('read')
  /** Ayahs (`page|verseKey`) the reader had to look at, across the session */
  const lookedAt = ref<string[]>([])
  /** Whether the current recall is the extra round over looked-at ayahs */
  const retrying = ref(false)
  // Looked-at ayahs of the current recall pass, for its retry round
  let passLooked: string[] = []
  const looping = ref(false)
  // The loop restarts only after playback has reached the block, not while it is still starting
  let loopReachedBlock = false
  // The Thai translation voice is muted while a block loops (it would break up the Arabic being
  // learnt) and restored when the loop stops
  let translationBeforeLoop: TranslationAudioSetting | null = null
  // The guide loops its own block, which the player's loop and per-ayah repeat would fight. They are set aside
  // in memory only (never written to the reader's saved settings) and put back when the guide ends.
  let playerBefore: { loopMode: LoopMode, loopRange: LoopRange | null, repeatCount: number } | null = null

  function quietPlayer() {
    if (recitation.loopMode === 'off' && recitation.repeatCount === 1) return
    playerBefore = { loopMode: recitation.loopMode, loopRange: recitation.loopRange, repeatCount: recitation.repeatCount }
    recitation.loopMode = 'off'
    recitation.loopRange = null
    recitation.repeatCount = 1
    recitation.rangeRound = 1
    // Paused at the old range end: a later play would continue past it
    if (recitation.rangeEnded) recitation.stop()
    recitation.rangeEnded = false
  }

  // A choice the reader made in the player meanwhile wins over the snapshot
  function restorePlayer() {
    const before = playerBefore
    playerBefore = null
    if (!before || recitation.loopMode !== 'off' || recitation.repeatCount !== 1) return
    recitation.loopMode = before.loopMode
    recitation.loopRange = before.loopRange
    recitation.repeatCount = before.repeatCount
    recitation.rangeRound = 1
    recitation.rangeEnded = false
  }

  const current = computed(() => blocks.value[index.value] ?? null)

  function slotsOf(list: GuideBlock[]) {
    return list.flatMap(b => hifz.blockSlots(b.page, b.block))
  }

  function focusOn(list: GuideBlock[]) {
    hifz.focusBlocks = new Set(list.map(b => b.id))
  }

  function beginStep(next: GuideStep) {
    step.value = next
    retrying.value = false
    passLooked = []
    stopLoop()
    const block = current.value
    if (!block) return
    if (next === 'read') {
      hifz.clearTests()
      focusOn([block])
    }
    else if (next === 'recall') {
      focusOn([block])
      hifz.startScoped(slotsOf([block]))
    }
    else if (next === 'link') {
      const sofar = blocks.value.slice(0, index.value + 1)
      focusOn(sofar)
      hifz.startScoped(slotsOf(sofar))
    }
    else {
      hifz.clearTests()
      hifz.focusBlocks = null
      library.markMemorised(block.page)
    }
  }

  // The walkthrough covers one page; in a spread that is the right-hand page, read first
  function start() {
    const page = mushafStore.spreadMode ? mushafStore.spreadPages[0] : mushafStore.currentPage
    const list = hifz.getPageBlocks(page).map(block => ({ id: `${page}:${block.block_index}`, page, block }))
    if (!list.length) return
    if (!hifz.isHifzColorEnabled) hifz.setHifzColors(true)
    blocks.value = list
    index.value = 0
    lookedAt.value = []
    active.value = true
    quietPlayer()
    hifz.setScopedTapHandler(() => mark(true))
    beginStep('read')
  }

  function end() {
    stopLoop()
    restorePlayer()
    active.value = false
    blocks.value = []
    hifz.clearTests()
    hifz.focusBlocks = null
    hifz.setScopedTapHandler(null)
  }

  /** The current hidden ayah: remembered (true) or looked at (false); reveals it either way */
  function mark(remembered: boolean) {
    const test = hifz.test
    if (!test?.scoped) return
    const slot = test.slots[test.hiddenFrom]
    if (slot && !remembered) {
      passLooked.push(slot)
      if (!lookedAt.value.includes(slot)) lookedAt.value.push(slot)
    }
    if (hifz.revealNext()) return
    finishPass()
  }

  // A pass with looked-at ayahs gets one more round over just those; then the step moves on
  function finishPass() {
    if ((step.value === 'recall' || step.value === 'link') && !retrying.value && passLooked.length) {
      const again = passLooked
      passLooked = []
      retrying.value = true
      hifz.startScoped(again)
      return
    }
    advance()
  }

  function advance() {
    if (step.value === 'read') beginStep('recall')
    else if (step.value === 'recall') beginStep(index.value > 0 ? 'link' : nextBlockStep())
    else if (step.value === 'link') beginStep(nextBlockStep())
  }

  function nextBlockStep(): GuideStep {
    if (index.value + 1 >= blocks.value.length) return 'done'
    index.value++
    return 'read'
  }

  /** Skip the rest of a step (the reader decides they are ready) */
  function skipStep() {
    advance()
  }

  // ── Looping the block's recitation during the read step ──

  function blockStart(block: GuideBlock) {
    const [surah, verse] = block.block.ayah_keys[0]!.split(':').map(Number)
    return { surah: surah!, verse: verse! }
  }

  function startLoop() {
    const block = current.value
    if (!block) return
    looping.value = true
    loopReachedBlock = false
    // The reader may have turned the player's loop back on between loops
    quietPlayer()
    if (recitation.translationAudio !== 'off') {
      translationBeforeLoop = recitation.translationAudio
      recitation.setTranslationAudio('off')
    }
    const { surah, verse } = blockStart(block)
    recitation.playVerse(surah, verse)
  }

  function stopLoop() {
    if (!looping.value) return
    looping.value = false
    recitation.stop()
    if (translationBeforeLoop) {
      recitation.setTranslationAudio(translationBeforeLoop)
      translationBeforeLoop = null
    }
  }

  function toggleLoop() {
    if (looping.value) stopLoop()
    else startLoop()
  }

  // Leaving the block's last ayah (or the surah ending) sends playback back to its first ayah
  watch(
    () => [recitation.activeVerseKey, recitation.status] as const,
    ([key, status]) => {
      const block = current.value
      if (!looping.value || !block) return
      const inBlock = !!key && block.block.ayah_keys.includes(key)
      if (inBlock && status === 'playing') loopReachedBlock = true
      if (loopReachedBlock && ((key && !inBlock) || status === 'idle')) {
        loopReachedBlock = false
        const { surah, verse } = blockStart(block)
        recitation.playVerse(surah, verse)
      }
    },
  )

  // A page turn ends whatever was going on
  watch(() => mushafStore.currentPage, () => {
    if (active.value) end()
  })

  return {
    active,
    blocks,
    index,
    step,
    current,
    lookedAt,
    retrying,
    looping,
    start,
    end,
    mark,
    skipStep,
    toggleLoop,
  }
})
