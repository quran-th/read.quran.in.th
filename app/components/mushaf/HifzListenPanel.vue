<script setup lang="ts">
/**
 * HifzListenPanel — the card shown while the reader picks colour blocks on the page to listen
 * to on repeat (see hifzListenStore). On a phone it takes the bottom toolbar's place and the page shrinks to fit above
 * it, so the last block stays in reach; from tablet up it floats above the player.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useHifzListenStore } from '~/stores/hifzListenStore'
import { useRecitationStore, RANGE_COUNTS } from '~/stores/recitationStore'

const listen = useHifzListenStore()
const recitation = useRecitationStore()
// Set by RecitationPlayerBar while it shows; the panel sits above it
const playerClearance = useState('player-bar-clearance', () => 0)

// The page reserves this much room at the bottom while the panel is docked (phone only)
const dockedHeight = useState('hifz-listen-height', () => 0)
const panel = ref<HTMLElement | null>(null)
let observer: ResizeObserver | null = null
function measure() {
  const el = panel.value
  dockedHeight.value = el && window.matchMedia('(max-width: 767px)').matches ? Math.ceil(el.getBoundingClientRect().height) : 0
}
watch(panel, (el) => {
  observer?.disconnect()
  if (!el) {
    dockedHeight.value = 0
    return
  }
  observer ??= new ResizeObserver(measure)
  observer.observe(el)
  measure()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  dockedHeight.value = 0
})

const countOptions = RANGE_COUNTS.map(v => ({ value: v as number, label: v === 0 ? 'ไม่หยุด' : `${v} รอบ` }))

const heading = computed(() => {
  const range = listen.range
  if (!range) return { title: 'แตะช่วงสีบนหน้าที่อยากฟัง', hint: 'แตะหลายช่วงต่อกันเพื่อฟังยาวขึ้น' }
  return { title: ayahRangeLabel(range.start, range.end), hint: `${listen.pickedCount} ช่วง · แตะช่วงเดิมเพื่อเอาออก` }
})

const buttonLabel = computed(() => {
  if (!listen.range) return 'เลือกช่วงก่อน'
  if (recitation.rangeCount === 0) return 'ฟังวนไม่หยุด'
  return recitation.rangeCount === 1 ? 'ฟัง 1 รอบ' : `ฟังวน ${recitation.rangeCount} รอบ`
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="translate-y-2 opacity-0"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
    leave-to-class="translate-y-2 opacity-0"
  >
    <section
      v-if="listen.active"
      ref="panel"
      role="region"
      aria-label="เลือกช่วงที่จะฟัง"
      class="fixed z-40 bg-paper-pill px-4 pt-3 max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-[20px] max-md:pb-[max(12px,env(safe-area-inset-bottom))] max-md:shadow-[0_-6px_20px_rgba(60,45,25,0.12)] md:inset-x-2 md:bottom-[calc(6rem_+_var(--reader-nav,0px))] md:mx-auto md:max-w-[440px] md:rounded-[20px] md:pb-3.5 md:shadow-menu"
      :style="playerClearance ? { bottom: `${playerClearance + 8}px` } : undefined"
    >
      <div class="flex items-center gap-2">
        <div class="min-w-0 flex-1" aria-live="polite">
          <h2 class="truncate text-base font-semibold text-ink">{{ heading.title }}</h2>
          <p class="truncate text-[12.5px] leading-snug text-ink-muted">{{ heading.hint }}</p>
        </div>
        <button
          type="button"
          class="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-paper-tint px-3 text-[13px] font-medium text-ink hover:bg-paper-tray"
          @click="listen.pickAll()"
        >
          {{ listen.pageCount > 1 ? 'ทั้ง 2 หน้า' : 'ทั้งหน้า' }}
        </button>
        <button
          type="button"
          aria-label="ยกเลิก"
          class="-mr-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-paper-tint hover:text-ink"
          @click="listen.cancel()"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>

      <div class="mt-2 flex items-center gap-2">
        <UiSegmented
          class="min-w-0 flex-1"
          kind="radio"
          size="sm"
          aria-label="จำนวนรอบที่ฟัง"
          :options="countOptions"
          :model-value="recitation.rangeCount"
          @update:model-value="recitation.setRangeCount(Number($event))"
        />
        <button
          type="button"
          :disabled="!listen.range"
          :aria-label="buttonLabel"
          class="tap-target relative flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-sage-600 px-4 text-sm font-semibold text-white hover:bg-sage-700 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-sage-600"
          @click="listen.listen()"
        >
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
          ฟัง
        </button>
      </div>
    </section>
  </Transition>
</template>
