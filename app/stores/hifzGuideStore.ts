import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useHifzStore } from '~/stores/hifzStore'
import { useMushafStore } from '~/stores/mushafStore'
import { useRecitationStore } from '~/stores/recitationStore'
import type { HifzBlock } from '~/utils/hifzBlocks'

/**
 * A guided memorising session over the page(s) on screen, one colour block at a time:
 *   read  — read (or listen to) the block again and again
 *   recall — recite it with the text hidden, revealing one ayah at a time and marking each
 *            as remembered or looked at; looked-at ayahs get one more round
 *   link  — from the second block on, recite every block so far, to join them up
 * then a summary, and a seven-day review kept on this device.
 */
export type GuideStep = 'read' | 'recall' | 'link' | 'done'

export const REVIEW_DAYS = 7
export const REVIEWS_PER_DAY = 5

interface GuideBlock {
  id: string
  page: number
  block: HifzBlock
}

interface ReviewEntry {
  /** Local date (YYYY-MM-DD) the page was memorised */
  startedOn: string
  /** Full-page review runs per local date */
  runs: Record<string, number>
}

const REVIEW_STORAGE_KEY = 'hifz-review'

function localDate(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function daysBetween(from: string, to: string) {
  return Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000)
}

export const useHifzGuideStore = defineStore('hifzGuide', () => {
  const hifz = useHifzStore()
  const mushafStore = useMushafStore()
  const recitation = useRecitationStore()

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
  /** True while a full-page review run (outside a session) is going */
  const reviewing = ref(false)

  const current = computed(() => blocks.value[index.value] ?? null)
  const pages = computed(() => [...new Set(blocks.value.map(b => b.page))])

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
    }
  }

  function start() {
    const visible = mushafStore.spreadMode ? [...mushafStore.spreadPages] : [mushafStore.currentPage]
    const list = visible.flatMap(page => hifz.getPageBlocks(page).map(block => ({ id: `${page}:${block.block_index}`, page, block })))
    if (!list.length) return
    if (!hifz.isHifzColorEnabled) hifz.setHifzColors(true)
    blocks.value = list
    index.value = 0
    lookedAt.value = []
    reviewing.value = false
    active.value = true
    hifz.setScopedTapHandler(() => mark(true))
    beginStep('read')
  }

  function end() {
    stopLoop()
    active.value = false
    reviewing.value = false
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
    if (reviewing.value) {
      finishReview()
      return
    }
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
    if (index.value + 1 >= blocks.value.length) {
      recordMemorised()
      return 'done'
    }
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
    const { surah, verse } = blockStart(block)
    recitation.playVerse(surah, verse)
  }

  function stopLoop() {
    if (!looping.value) return
    looping.value = false
    recitation.stop()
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

  // ── Seven-day review, kept on this device ──

  const reviews = ref<Record<string, ReviewEntry>>({})

  function loadReviews() {
    if (!import.meta.client) return
    try {
      reviews.value = JSON.parse(window.localStorage.getItem(REVIEW_STORAGE_KEY) ?? '{}')
    }
    catch {
      reviews.value = {}
    }
  }

  function saveReviews() {
    try {
      window.localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(reviews.value))
    }
    catch {
      // private browsing: the review lives for this visit only
    }
  }

  function recordMemorised() {
    const today = localDate()
    for (const page of pages.value) {
      const entry = reviews.value[page]
      if (!entry || daysBetween(entry.startedOn, today) >= REVIEW_DAYS) reviews.value[page] = { startedOn: today, runs: {} }
    }
    reviews.value = { ...reviews.value }
    saveReviews()
  }

  /** Review progress for a page: which of the seven days are done and today's runs, or null */
  function reviewFor(page: number) {
    const entry = reviews.value[page]
    if (!entry) return null
    const today = localDate()
    const day = daysBetween(entry.startedOn, today)
    if (day >= REVIEW_DAYS) return null
    const days = Array.from({ length: REVIEW_DAYS }, (_, i) => {
      const date = new Date(`${entry.startedOn}T00:00:00`)
      date.setDate(date.getDate() + i)
      const runs = entry.runs[localDate(date)] ?? 0
      return { runs, done: runs >= REVIEWS_PER_DAY, today: i === day, past: i < day }
    })
    return { day: day + 1, days, todayRuns: entry.runs[today] ?? 0 }
  }

  /** A full-page recall run that counts toward today's review */
  function startReview() {
    const visible = mushafStore.spreadMode ? [...mushafStore.spreadPages] : [mushafStore.currentPage]
    const list = visible.flatMap(page => hifz.getPageBlocks(page).map(block => ({ id: `${page}:${block.block_index}`, page, block })))
    if (!list.length) return
    if (!hifz.isHifzColorEnabled) hifz.setHifzColors(true)
    blocks.value = list
    index.value = 0
    lookedAt.value = []
    active.value = true
    reviewing.value = true
    step.value = 'link'
    hifz.focusBlocks = null
    hifz.setScopedTapHandler(() => mark(true))
    hifz.startScoped(slotsOf(list))
  }

  function finishReview() {
    const today = localDate()
    for (const page of pages.value) {
      const entry = reviews.value[page]
      if (entry) entry.runs[today] = (entry.runs[today] ?? 0) + 1
    }
    reviews.value = { ...reviews.value }
    saveReviews()
    reviewing.value = false
    step.value = 'done'
    hifz.focusBlocks = null
  }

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
    reviewing,
    reviews,
    start,
    end,
    mark,
    skipStep,
    toggleLoop,
    loadReviews,
    reviewFor,
    startReview,
  }
})
