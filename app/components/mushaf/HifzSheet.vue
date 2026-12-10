<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useHifzStore } from '~/stores/hifzStore'
import { useHifzGuideStore, REVIEW_DAYS, REVIEWS_PER_DAY } from '~/stores/hifzGuideStore'
import { useLibraryStore } from '~/stores/libraryStore'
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
const library = useLibraryStore()

// The routine printed in hifz Mushafs: per colour block, read up to 40 minutes, then memorise for 20
const memoriseSteps = [
  { title: 'อ่านซ้ำ', time: 'ไม่เกิน 40 นาที', hint: 'อ่านหรือฟังวนช่วงนี้จนคล่องปาก' },
  { title: 'ท่องจำ', time: '20 นาที', hint: 'แตะหรือคลิกบนช่วงสี เพื่อปิดตัวบทและเริ่มท่องจากความจำ ลืมจุดไหน แตะบริเวณอายะห์นั้นเพื่อเปิดดู' },
  { title: 'ต่อกับช่วงก่อน', time: '', hint: 'เมื่อสามารถจดจำทั้งช่วงสีได้แล้ว ให้ท่องตั้งแต่ส่วนก่อนหน้าที่ท่องไปแล้วเชื่อมกับช่วงสีปัจจุบันที่ท่อง และให้ทบทวนซ้ำในทุก ๆ วันต่อเนื่อง' },
]

function startGuide() {
  guide.start()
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
        class="absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-[20px] bg-paper-pill shadow-[0_-8px_24px_rgba(60,45,25,0.12)] md:inset-x-auto md:top-[calc(var(--reader-top,64px)_+_8px)] md:right-3 md:bottom-auto md:w-[360px] md:rounded-[16px] md:shadow-menu"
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

          <button
            v-for="page in pages"
            :key="page"
            type="button"
            :aria-pressed="library.isMemorising(page)"
            class="mt-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-paper-tint"
            @click="library.toggleMemorise(page)"
          >
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors"
              :class="library.isMemorising(page) ? 'bg-sage-600 text-white' : 'bg-paper-tray text-ink-icon'"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-if="library.isMemorising(page)" d="M20 6 9 17l-5-5" /><path v-else d="M12 5v14M5 12h14" /></svg>
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="text-sm font-medium text-ink">
                <template v-if="library.isMemorising(page)">{{ pages.length > 1 ? `หน้า ${page} อยู่ในรายการท่องจำ` : 'หน้านี้อยู่ในรายการท่องจำ' }}</template>
                <template v-else>{{ pages.length > 1 ? `เพิ่มหน้า ${page} ในรายการท่องจำ` : 'เพิ่มหน้านี้ในรายการท่องจำ' }}</template>
              </span>
              <span class="text-xs text-ink-muted">{{ library.isMemorising(page) ? 'แตะอีกครั้งเพื่อเอาออก' : 'ดูรายการได้ที่คลังของฉัน' }}</span>
            </span>
          </button>

          <div class="mt-2 rounded-xl bg-paper-tint px-3 py-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-medium text-ink">วิธีท่องจำทีละช่วง</span>
              <span aria-hidden="true" class="flex gap-0.5">
                <span v-for="token in HIFZ_COLOR_TOKENS.slice(0, 3)" :key="token" class="h-2.5 w-2.5 rounded-full bg-(--hifz-accent) opacity-70" :class="token" />
              </span>
            </div>
            <p class="mt-0.5 text-xs text-ink-muted">ท่องจำทีละช่วงสี ใช้เวลาช่วงสีละประมาณ 1 ชั่วโมง</p>

            <ol class="mt-2.5 space-y-2">
              <li v-for="(s, i) in memoriseSteps" :key="s.title" class="flex gap-2.5">
                <span class="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage-600 text-[11px] font-semibold tabular-nums text-white">{{ i + 1 }}</span>
                <span class="min-w-0">
                  <span class="flex items-baseline gap-1.5">
                    <span class="text-[13px] font-medium text-ink">{{ s.title }}</span>
                    <span v-if="s.time" class="text-[11px] tabular-nums text-sage-700">{{ s.time }}</span>
                  </span>
                  <span class="block text-xs leading-relaxed text-ink-muted">{{ s.hint }}</span>
                </span>
              </li>
            </ol>

            <div class="mt-2.5 rounded-lg bg-paper-pill px-2.5 py-2 shadow-pill">
              <div class="flex items-baseline justify-between gap-2">
                <span class="text-[13px] font-medium text-ink">ทบทวนเมื่อครบหน้า</span>
                <span class="text-[11px] tabular-nums text-sage-700">วันละ {{ REVIEWS_PER_DAY }} รอบ</span>
              </div>
              <p class="text-xs leading-relaxed text-ink-muted">ท่องทั้งหน้าซ้ำต่อเนื่อง {{ REVIEW_DAYS }} วัน</p>
              <div aria-hidden="true" class="mt-1.5 grid grid-cols-7 gap-1">
                <span v-for="d in REVIEW_DAYS" :key="d" class="flex h-5 items-center justify-center rounded-md bg-paper-tint text-[10px] tabular-nums text-ink-muted">{{ d }}</span>
              </div>
            </div>

            <button type="button" class="mt-3 h-9 w-full cursor-pointer rounded-xl bg-sage-600 px-3 text-sm font-medium text-white hover:bg-sage-700" @click="startGuide">
              ดูตัวอย่างวิธีใช้งานระบบช่วยท่องจำ
            </button>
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
