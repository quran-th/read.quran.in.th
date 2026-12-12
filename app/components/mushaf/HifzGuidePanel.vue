<script setup lang="ts">
/**
 * HifzGuidePanel — the step guide for a memorising session (see hifzGuideStore), floating
 * under the header so the recitation bar at the bottom stays free.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useHifzGuideStore, REVIEW_DAYS, REVIEWS_PER_DAY } from '~/stores/hifzGuideStore'
import { useHifzStore } from '~/stores/hifzStore'

const guide = useHifzGuideStore()
const hifz = useHifzStore()
// Set by RecitationPlayerBar while it shows; the panel sits above it
const playerClearance = useState('player-bar-clearance', () => 0)

function ayahRange(keys: string[]) {
  const [surah, first] = keys[0]!.split(':')
  const last = keys[keys.length - 1]!.split(':')[1]
  return first === last ? `${surah}:${first}` : `${surah}:${first}–${last}`
}

const steps = computed(() => {
  const list: { key: 'read' | 'recall' | 'link'; label: string }[] = [
    { key: 'read', label: 'อ่าน' },
    { key: 'recall', label: 'ท่อง' },
  ]
  if (guide.index > 0) list.push({ key: 'link', label: 'ต่อ' })
  return list
})

const stepIndex = computed(() => steps.value.findIndex(s => s.key === guide.step))
const inBlock = computed(() => !!guide.current && guide.step !== 'done')

// One short instruction per step; the panel stays a glance, not a paragraph
const heading = computed(() => {
  if (guide.retrying) return { title: 'ทวนอายะห์ที่เปิดดู', hint: 'อีกรอบเฉพาะอายะห์ที่เพิ่งติด' }
  switch (guide.step) {
    case 'read':
      return { title: 'อ่านซ้ำให้คล่อง', hint: 'อ่านหรือฟังวนจนจำได้ แล้วค่อยเริ่มท่อง' }
    case 'recall':
      return { title: 'ท่องโดยไม่ดูตัวบท', hint: 'เริ่มจากคำขึ้นต้นที่เห็น ติดตรงไหนกด «ต้องเปิดดู»' }
    case 'link':
      return { title: 'ต่อกับช่วงก่อนหน้า', hint: 'ท่องตั้งแต่ช่วงแรกถึงช่วงนี้ให้ต่อเนื่อง' }
    default:
      return { title: 'ท่องครบหน้าแล้ว', hint: `ใช้วิธีเดียวกันได้ทุกหน้า แล้วทบทวนวันละ ${REVIEWS_PER_DAY} รอบ ต่อเนื่อง ${REVIEW_DAYS} วัน` }
  }
})

const lookedLabels = computed(() => guide.lookedAt.map(slot => slot.split('|')[1]))
const ayahCount = computed(() => guide.blocks.reduce((n, b) => n + b.block.ayah_keys.length, 0))
const testing = computed(() => !!hifz.test?.scoped)

// The panel keeps clear of the ayahs being worked on: when they sit in the top half of the
// screen it moves to the bottom, above the recitation bar
const atBottom = ref(false)
function place() {
  const focus = hifz.focusBlocks
  if (!focus?.size) {
    atBottom.value = false
    return
  }
  let top = Infinity
  let bottom = -Infinity
  for (const id of focus) {
    document.querySelectorAll<HTMLElement>(`.quran-word[data-hifz-block="${id}"]`).forEach((el) => {
      const r = el.getBoundingClientRect()
      top = Math.min(top, r.top)
      bottom = Math.max(bottom, r.bottom)
    })
  }
  if (top === Infinity) return
  atBottom.value = (top + bottom) / 2 < window.innerHeight / 2
}
watch(() => [hifz.focusBlocks, guide.step, guide.index], async () => {
  await nextTick()
  place()
})
onMounted(() => window.addEventListener('resize', place))
onBeforeUnmount(() => window.removeEventListener('resize', place))
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="-translate-y-2 opacity-0"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
    leave-to-class="-translate-y-2 opacity-0"
  >
    <section
      v-if="guide.active"
      aria-label="ฝึกท่องทีละช่วง"
      class="fixed inset-x-2 z-40 mx-auto max-w-[440px] rounded-[20px] bg-paper-pill px-4 pt-3 pb-3.5 shadow-menu"
      :class="atBottom ? 'bottom-[calc(6rem_+_var(--reader-nav,0px))]' : 'top-[calc(var(--reader-top,0px)_+_12px)]'"
      :style="atBottom && playerClearance ? { bottom: `${playerClearance + 8}px` } : undefined"
    >
      <!-- Block progress: one pill per block in its colour; done ones full, the current one wide -->
      <div class="flex items-center gap-2">
        <div class="flex flex-1 items-center gap-1" :aria-label="`ช่วงที่ ${guide.index + 1} จาก ${guide.blocks.length}`">
          <span
            v-for="(b, i) in guide.blocks"
            :key="b.id"
            aria-hidden="true"
            class="h-1.5 rounded-full bg-(--hifz-accent) transition-all duration-300"
            :class="[
              b.block.color_token,
              guide.step === 'done' || i < guide.index ? 'w-3 opacity-90' : i === guide.index ? 'w-7 opacity-90' : 'w-3 opacity-25',
            ]"
          />
        </div>
        <button
          type="button"
          aria-label="จบการฝึก"
          class="tap-target relative -mr-1.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-paper-tint hover:text-ink"
          @click="guide.end()"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>

      <div class="mt-1 flex items-baseline gap-2">
        <h2 class="text-[17px] font-semibold text-ink">{{ heading.title }}</h2>
        <span v-if="inBlock" class="text-[13px] tabular-nums text-ink-muted">อายะห์ {{ ayahRange(guide.current!.block.ayah_keys) }}</span>
      </div>
      <p class="mt-0.5 text-[13px] leading-snug text-ink-muted">{{ heading.hint }}</p>

      <p v-if="guide.step === 'done'" class="mt-2 text-[13px] text-ink-soft">
        {{ guide.blocks.length }} ช่วง · {{ ayahCount }} อายะห์ ·
        <template v-if="lookedLabels.length">เปิดดู {{ lookedLabels.join(', ') }}</template>
        <template v-else>ไม่ต้องเปิดดูเลย</template>
      </p>

      <div class="mt-3 flex items-center gap-2">
        <!-- Where this block is in its steps -->
        <ol v-if="inBlock" class="mr-auto flex items-center gap-1 rounded-full bg-paper-tint p-1 text-[12px]" aria-label="ขั้นตอน">
          <li
            v-for="(s, i) in steps"
            :key="s.key"
            class="whitespace-nowrap rounded-full px-2 py-1 transition-colors sm:px-2.5"
            :class="i === stepIndex ? 'bg-paper-pill font-semibold text-sage-700 shadow-pill' : i < stepIndex ? 'text-sage-600' : 'text-ink-muted'"
            :aria-current="i === stepIndex ? 'step' : undefined"
          >
            {{ s.label }}
          </li>
        </ol>
        <span v-else class="mr-auto" />

        <template v-if="guide.step === 'read'">
          <button
            type="button"
            :aria-label="guide.looping ? 'หยุดฟัง' : 'ฟังวนช่วงนี้'"
            :aria-pressed="guide.looping"
            class="tap-target relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
            :class="guide.looping ? 'bg-sage-600 text-white' : 'bg-paper-tint text-ink-icon hover:text-ink'"
            @click="guide.toggleLoop()"
          >
            <svg v-if="!guide.looping" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
            <svg v-else aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          </button>
          <button type="button" class="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-sage-600 px-5 text-sm font-semibold text-white hover:bg-sage-700" @click="guide.skipStep()">
            เริ่มท่อง
          </button>
        </template>

        <template v-else-if="testing">
          <button
            type="button"
            aria-label="ข้ามขั้นนี้"
            title="ข้ามขั้นนี้"
            class="tap-target relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-paper-tint hover:text-ink"
            @click="guide.skipStep()"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 17 5-5-5-5" /><path d="m13 17 5-5-5-5" /></svg>
          </button>
          <button type="button" class="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-paper-tint px-3 text-sm font-medium text-ink hover:bg-paper-tray sm:px-4" @click="guide.mark(false)">
            ต้องเปิดดู
          </button>
          <button type="button" class="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-sage-600 px-4 text-sm font-semibold text-white hover:bg-sage-700 sm:px-5" @click="guide.mark(true)">
            จำได้
          </button>
        </template>

        <template v-else-if="guide.step === 'done'">
          <button type="button" class="h-10 cursor-pointer rounded-full px-4 text-sm font-medium text-ink-icon hover:bg-paper-tint" @click="guide.start()">
            ดูคำแนะนำใหม่
          </button>
          <button type="button" class="h-10 cursor-pointer rounded-full bg-sage-600 px-5 text-sm font-semibold text-white hover:bg-sage-700" @click="guide.end()">
            เข้าใจแล้ว
          </button>
        </template>

      </div>
    </section>
  </Transition>
</template>
