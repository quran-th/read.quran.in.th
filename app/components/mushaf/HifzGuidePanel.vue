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

function ayahRange(keys: string[]) {
  const [surah, first] = keys[0]!.split(':')
  const last = keys[keys.length - 1]!.split(':')[1]
  return first === last ? `${surah}:${first}` : `${surah}:${first}–${last}`
}

const steps = computed(() => {
  const list: { key: 'read' | 'recall' | 'link'; label: string }[] = [
    { key: 'read', label: 'อ่านซ้ำ' },
    { key: 'recall', label: 'ท่องปิดตัวบท' },
  ]
  if (guide.index > 0) list.push({ key: 'link', label: 'ต่อกับช่วงก่อน' })
  return list
})

const stepIndex = computed(() => steps.value.findIndex(s => s.key === guide.step))

const title = computed(() => {
  if (guide.reviewing) return 'ทบทวนทั้งหน้า'
  if (guide.step === 'done') return 'ท่องครบหน้าแล้ว'
  return `ช่วงที่ ${guide.index + 1} จาก ${guide.blocks.length}`
})

const guideText = computed(() => {
  if (guide.reviewing) return 'ท่องทั้งหน้าโดยไม่ดูตัวบท เฉลยทีละอายะห์ ถ้าติดให้กด «ต้องเปิดดู»'
  if (guide.retrying) return 'ทวนอีกรอบเฉพาะอายะห์ที่เพิ่งเปิดดู'
  switch (guide.step) {
    case 'read':
      return 'อ่านช่วงนี้ซ้ำหลาย ๆ รอบจนคล่องปาก หรือฟังเสียงอ่านวนช่วงนี้ เมื่อรู้สึกว่าจำได้แล้วจึงไปขั้นต่อไป'
    case 'recall':
      return 'ท่องช่วงนี้โดยไม่ดูตัวบท เริ่มจากคำขึ้นต้นที่เห็น ท่องได้ให้กด «จำได้» ถ้าติดให้กด «ต้องเปิดดู» อายะห์นั้นจะถูกทวนอีกรอบ'
    case 'link':
      return 'ท่องต่อเนื่องตั้งแต่ช่วงแรกจนถึงช่วงนี้ เพื่อเชื่อมรอยต่อระหว่างช่วงให้แน่น'
    default:
      return `ทบทวนหน้านี้วันละ ${REVIEWS_PER_DAY} รอบ ต่อเนื่อง ${REVIEW_DAYS} วัน เพื่อให้จำได้ติดทน`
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
      class="fixed inset-x-2 z-40 mx-auto max-w-[560px] rounded-[16px] bg-paper-pill p-3 shadow-menu transition-[top,bottom] duration-300 sm:p-4"
      :class="atBottom ? 'bottom-24' : 'top-16'"
    >
      <div class="flex items-start gap-3">
        <span
          v-if="guide.current && guide.step !== 'done' && !guide.reviewing"
          aria-hidden="true"
          class="mt-1.5 h-3 w-3 shrink-0 rounded-full bg-(--hifz-accent)"
          :class="guide.current.block.color_token"
        />
        <div class="min-w-0 flex-1">
          <h2 class="text-[15px] font-semibold text-ink">
            {{ title }}
            <span v-if="guide.current && guide.step !== 'done' && !guide.reviewing" class="ml-1 text-sm font-normal tabular-nums text-ink-muted">
              อายะห์ {{ ayahRange(guide.current.block.ayah_keys) }}
            </span>
          </h2>

          <ol v-if="guide.step !== 'done' && !guide.reviewing" class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <li v-for="(s, i) in steps" :key="s.key" class="flex items-center gap-1.5" :class="i === stepIndex ? 'font-semibold text-sage-700' : i < stepIndex ? 'text-ink-muted line-through decoration-ink-muted/40' : 'text-ink-muted'">
              <span
                class="flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] tabular-nums"
                :class="i === stepIndex ? 'bg-sage-600 text-white' : 'bg-paper-tray text-ink-muted'"
              >{{ i + 1 }}</span>
              {{ s.label }}
              <span v-if="i < steps.length - 1" aria-hidden="true" class="text-ink-muted/50">›</span>
            </li>
          </ol>

          <p class="mt-2 text-[13px] leading-relaxed text-ink-soft">{{ guideText }}</p>

          <template v-if="guide.step === 'done' && !guide.reviewing">
            <p class="mt-2 text-[13px] text-ink-soft">
              {{ guide.blocks.length }} ช่วง · {{ ayahCount }} อายะห์
              <template v-if="lookedLabels.length"> · เปิดดู {{ lookedLabels.length }} ครั้ง ({{ lookedLabels.join(', ') }})</template>
              <template v-else> · ไม่ต้องเปิดดูเลย</template>
            </p>
          </template>
        </div>
        <button
          type="button"
          aria-label="จบการฝึก"
          class="-mt-1 -mr-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon hover:bg-paper-tint"
          @click="guide.end()"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
        <template v-if="guide.step === 'read'">
          <button
            type="button"
            class="mr-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-ink-icon hover:bg-paper-tint"
            :aria-pressed="guide.looping"
            @click="guide.toggleLoop()"
          >
            <svg v-if="!guide.looping" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
            <svg v-else aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            {{ guide.looping ? 'หยุดฟัง' : 'ฟังวนช่วงนี้' }}
          </button>
          <button type="button" class="h-9 cursor-pointer rounded-xl bg-sage-600 px-4 text-sm font-medium text-white hover:bg-sage-700" @click="guide.skipStep()">
            พร้อมท่อง
          </button>
        </template>

        <template v-else-if="testing">
          <button
            v-if="!guide.reviewing"
            type="button"
            class="mr-auto h-9 cursor-pointer rounded-xl px-3 text-[13px] text-ink-muted hover:bg-paper-tint hover:text-ink"
            @click="guide.skipStep()"
          >
            ข้ามขั้นนี้
          </button>
          <button type="button" class="h-9 cursor-pointer rounded-xl bg-paper-tray px-4 text-sm font-medium text-ink hover:bg-paper-tint" @click="guide.mark(false)">
            ต้องเปิดดู
          </button>
          <button type="button" class="h-9 cursor-pointer rounded-xl bg-sage-600 px-4 text-sm font-medium text-white hover:bg-sage-700" @click="guide.mark(true)">
            จำได้
          </button>
        </template>

        <template v-else-if="guide.step === 'done'">
          <button type="button" class="h-9 cursor-pointer rounded-xl px-4 text-sm font-medium text-ink-icon hover:bg-paper-tint" @click="guide.end()">
            เสร็จ
          </button>
          <button type="button" class="h-9 cursor-pointer rounded-xl bg-sage-600 px-4 text-sm font-medium text-white hover:bg-sage-700" @click="guide.startReview()">
            ทบทวนทั้งหน้า
          </button>
        </template>
      </div>
    </section>
  </Transition>
</template>
