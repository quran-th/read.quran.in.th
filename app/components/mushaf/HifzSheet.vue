<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useHifzStore } from '~/stores/hifzStore'
import { useHifzGuideStore, REVIEW_DAYS, REVIEWS_PER_DAY } from '~/stores/hifzGuideStore'
import { HIFZ_COLOR_TOKENS } from '~/utils/hifzBlocks'

interface Props {
  open: boolean
  /** The Mushaf pages on screen, right page first */
  pages: number[]
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const hifz = useHifzStore()
const guide = useHifzGuideStore()

const pageReviews = computed(() =>
  props.pages.map(page => ({ page, review: guide.reviewFor(page) })).filter(r => r.review),
)

function startGuide() {
  guide.start()
  emit('close')
}

function startReview() {
  guide.startReview()
  emit('close')
}

function ayahRange(keys: string[]) {
  const [surah, first] = keys[0]!.split(':')
  const last = keys[keys.length - 1]!.split(':')[1]
  return first === last ? `${surah}:${first}` : `${surah}:${first}–${last}`
}

const pageBlocks = computed(() =>
  props.pages.map(page => ({
    page,
    blocks: hifz.getPageBlocks(page).map(block => ({
      id: `${page}:${block.block_index}`,
      block,
      token: block.color_token,
      range: ayahRange(block.ayah_keys),
    })),
  })),
)

const anyTested = computed(() => hifz.test !== null)

function toggleAll() {
  if (anyTested.value) hifz.clearTests()
  else hifz.testAll()
}

const engines = [
  { key: 'balanced', label: '3–4 ช่วงต่อหน้า', hint: 'ช่วงละราว 4 บรรทัด ตัดให้แต่ละช่วงยาวใกล้เคียงกัน' },
  { key: 'thirds', label: '3 ช่วงต่อหน้า', hint: 'แบ่งหน้าเป็นสามส่วน เหลือง เขียว ฟ้า ช่วงละราว 5 บรรทัด แบบมุศฮัฟฮาฟาซันสามสี' },
] as const

function status(id: string, total: number) {
  const revealed = hifz.revealedCount(id)
  if (revealed === null) return `${total} อายะห์`
  return revealed === total ? `เฉลยครบ ${total}/${total}` : `เฉลยแล้ว ${revealed}/${total}`
}

const closeButton = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    guide.loadReviews()
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    closeButton.value?.focus({ preventScroll: true })
  }
  else if (opener && opener !== document.body) {
    opener.focus({ preventScroll: true })
    opener = null
  }
})

function handleKeydown(e: KeyboardEvent) {
  if (props.open && e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-200"
    leave-active-class="transition-opacity duration-150"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div v-if="open" class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-[rgba(40,32,20,0.28)] md:bg-transparent" aria-hidden="true" @click="emit('close')" />
      <!-- A bottom sheet on phones; from tablet up it drops from its header button at the top right -->
      <div
        role="dialog"
        aria-modal="true"
        aria-label="โหมดท่องจำ"
        class="absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-[20px] bg-paper-pill shadow-[0_-8px_24px_rgba(60,45,25,0.12)] md:inset-x-auto md:top-[56px] md:right-3 md:bottom-auto md:w-[360px] md:rounded-[16px] md:shadow-menu"
      >
        <div class="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-[#cdc6b8] md:hidden" aria-hidden="true" />
        <div class="flex shrink-0 items-center gap-3 pt-2 pr-2 pl-5 md:pt-3">
          <div class="flex min-w-0 flex-1 flex-col">
            <h2 class="text-base font-semibold text-ink">โหมดท่องจำ</h2>
            <span class="text-xs text-ink-muted">แบ่งหน้าแบบมุศฮัฟฮาฟาซัน</span>
          </div>
          <button
            ref="closeButton"
            type="button"
            aria-label="ปิด"
            class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon hover:bg-paper-tint"
            @click="emit('close')"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </div>

        <div class="scrollbar-dot min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-6 md:pb-3">
          <button
            type="button"
            role="switch"
            :aria-checked="hifz.isHifzColorEnabled"
            class="flex w-full cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-paper-tint"
            @click="hifz.setHifzColors(!hifz.isHifzColorEnabled)"
          >
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="flex items-center gap-2 text-sm font-medium text-ink">
                แถบสีท่องจำ
                <span aria-hidden="true" class="flex gap-0.5">
                  <span v-for="token in HIFZ_COLOR_TOKENS" :key="token" class="h-2.5 w-2.5 rounded-full bg-(--hifz-accent) opacity-70" :class="token" />
                </span>
              </span>
              <span class="text-xs leading-relaxed text-ink-muted">แบ่งแต่ละหน้าเป็น 3–4 ช่วงสี ตัดที่ท้ายอายะห์เสมอ ไว้แบ่งส่วนท่องจำและทบทวน</span>
            </span>
            <span
              class="relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors"
              :class="hifz.isHifzColorEnabled ? 'bg-sage-500' : 'bg-paper-tray'"
            >
              <span
                class="absolute top-[3px] left-[3px] h-[18px] w-[18px] rounded-full bg-paper-pill shadow-[0_1px_2px_rgba(60,45,25,0.25)] transition-transform"
                :class="hifz.isHifzColorEnabled ? 'translate-x-4' : 'translate-x-0'"
              />
            </span>
          </button>

          <div class="mt-2 rounded-xl bg-paper-tint px-3 py-3">
            <div class="text-sm font-medium text-ink">ฝึกท่องทีละช่วง</div>
            <p class="mt-0.5 text-xs leading-relaxed text-ink-muted">อ่านซ้ำ ท่องปิดตัวบท แล้วต่อกับช่วงก่อน ทีละช่วงจนครบหน้า จากนั้นทบทวนวันละ {{ REVIEWS_PER_DAY }} รอบ ต่อเนื่อง {{ REVIEW_DAYS }} วัน</p>
            <div v-for="r in pageReviews" :key="r.page" class="mt-2 flex items-center gap-2 text-xs text-ink-soft">
              <span v-if="pageReviews.length > 1" class="text-ink-muted">หน้า {{ r.page }}</span>
              <span class="tabular-nums">วันที่ {{ r.review!.day }}/{{ REVIEW_DAYS }}</span>
              <span class="flex gap-1" aria-hidden="true">
                <span
                  v-for="(d, i) in r.review!.days"
                  :key="i"
                  class="h-2 w-2 rounded-full"
                  :class="d.done ? 'bg-sage-600' : d.today ? 'bg-sage-500/40 ring-1 ring-sage-600' : 'bg-paper-tray'"
                />
              </span>
              <span class="ml-auto tabular-nums">วันนี้ {{ r.review!.todayRuns }}/{{ REVIEWS_PER_DAY }} รอบ</span>
            </div>
            <div class="mt-2.5 flex gap-2">
              <button type="button" class="h-9 flex-1 cursor-pointer rounded-xl bg-sage-600 px-3 text-sm font-medium text-white hover:bg-sage-700" @click="startGuide">
                เริ่มฝึกท่องหน้านี้
              </button>
              <button v-if="pageReviews.length" type="button" class="h-9 flex-1 cursor-pointer rounded-xl bg-paper-pill px-3 text-sm font-medium text-ink shadow-pill hover:bg-paper-tray" @click="startReview">
                ทบทวนทั้งหน้า
              </button>
            </div>
          </div>

          <template v-if="hifz.isHifzColorEnabled">
            <div class="mt-2 px-2">
              <span class="text-xs font-medium tracking-[0.02em] text-ink-muted">การแบ่งช่วง</span>
              <div role="radiogroup" aria-label="การแบ่งช่วง" class="mt-1.5 grid grid-cols-2 gap-1 rounded-[10px] bg-paper-tray p-[3px]">
                <button
                  v-for="e in engines"
                  :key="e.key"
                  type="button"
                  role="radio"
                  :aria-checked="hifz.engine === e.key"
                  class="h-8 cursor-pointer rounded-lg text-[13px] font-medium transition-colors"
                  :class="hifz.engine === e.key ? 'bg-paper-pill text-ink shadow-pill' : 'text-ink-muted hover:text-ink'"
                  @click="hifz.setEngine(e.key)"
                >
                  {{ e.label }}
                </button>
              </div>
              <p class="mt-1.5 text-xs leading-relaxed text-ink-muted">{{ engines.find(e => e.key === hifz.engine)?.hint }}</p>
            </div>

            <div class="mt-3 flex items-center justify-between px-2">
              <span class="text-xs font-medium tracking-[0.02em] text-ink-muted">ทดสอบความจำ</span>
              <button
                type="button"
                class="h-8 cursor-pointer rounded-lg px-2.5 text-[13px] font-medium text-sage-600 hover:bg-paper-tint"
                @click="toggleAll"
              >
                {{ anyTested ? 'เฉลยทั้งหมด' : 'ซ่อนทั้งหมด' }}
              </button>
            </div>
            <p class="px-2 pb-1 text-xs leading-relaxed text-ink-muted">
              ขณะเปิดแถบสี แตะอายะห์ที่จะเริ่มท่อง อายะห์นั้นและอายะห์ถัดไปบนหน้าจอจะถูกซ่อน แตะต่อเพื่อเฉลยทีละอายะห์ อายะห์ถัดไปจะเหลือคำขึ้นต้นไว้ช่วยนึก ปิดแถบสีเมื่อต้องการแตะอายะห์เพื่อดูคำแปล
            </p>
            <div v-for="p in pageBlocks" :key="p.page" class="mt-1">
              <div v-if="pageBlocks.length > 1" class="px-2 pt-1 pb-0.5 text-[11px] text-ink-muted">หน้า {{ p.page }}</div>
              <button
                v-for="b in p.blocks"
                :key="b.id"
                type="button"
                class="flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-2 text-left hover:bg-paper-tint"
                :class="b.token"
                @click="hifz.pressEye({ id: b.id, block: b.block })"
                @pointerenter="hifz.hoveredBlock = b.id"
                @pointerleave="hifz.hoveredBlock = null"
              >
                <span aria-hidden="true" class="h-5 w-[3px] shrink-0 rounded-full bg-(--hifz-accent) opacity-80" />
                <span class="flex-1 text-sm tabular-nums text-ink-soft">อายะห์ {{ b.range }}</span>
                <span class="text-xs tabular-nums text-ink-muted">{{ status(b.id, b.block.ayah_keys.length) }}</span>
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>
