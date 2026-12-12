<script setup lang="ts">
/**
 * HifzListenPanel — the card shown while the reader picks colour blocks on the page to listen
 * to on repeat (see hifzListenStore). Sits at the bottom above the player, like the guide panel.
 */
import { computed } from 'vue'
import { useHifzListenStore } from '~/stores/hifzListenStore'
import { useRecitationStore, RANGE_COUNTS } from '~/stores/recitationStore'

const listen = useHifzListenStore()
const recitation = useRecitationStore()
// Set by RecitationPlayerBar while it shows; the panel sits above it
const playerClearance = useState('player-bar-clearance', () => 0)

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
      role="region"
      aria-label="เลือกช่วงที่จะฟัง"
      class="fixed inset-x-2 bottom-[calc(6rem_+_var(--reader-nav,0px))] z-40 mx-auto max-w-[440px] rounded-[20px] bg-paper-pill px-4 pt-3 pb-3.5 shadow-menu"
      :style="playerClearance ? { bottom: `${playerClearance + 8}px` } : undefined"
    >
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1 pt-1" aria-live="polite">
          <h2 class="text-[17px] font-semibold text-ink">{{ heading.title }}</h2>
          <p class="mt-0.5 text-[13px] leading-snug text-ink-muted">{{ heading.hint }}</p>
        </div>
        <button
          type="button"
          aria-label="ยกเลิก"
          class="-mt-1 -mr-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-paper-tint hover:text-ink"
          @click="listen.cancel()"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>

      <div class="mt-2.5 flex items-center gap-2">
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
          class="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-paper-tint px-3.5 text-sm font-medium text-ink hover:bg-paper-tray"
          @click="listen.pickAll()"
        >
          {{ listen.pageCount > 1 ? 'ทั้ง 2 หน้า' : 'ทั้งหน้า' }}
        </button>
      </div>

      <button
        type="button"
        :disabled="!listen.range"
        class="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sage-600 px-3 text-sm font-semibold text-white hover:bg-sage-700 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-sage-600"
        @click="listen.listen()"
      >
        <svg v-if="listen.range" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
        {{ buttonLabel }}
      </button>
    </section>
  </Transition>
</template>
