<script setup lang="ts">
/** The player settings with their header (title or back, and close), shown in a sheet or inside the player card */
import { storeToRefs } from "pinia";
import {
  useRecitationStore,
  PLAYBACK_SPEEDS,
  REPEAT_OPTIONS,
  MAX_PAUSE_SECONDS,
  RANGE_COUNTS,
  type LoopMode,
  type LoopRange,
} from "~/stores/recitationStore";
import { useHifzGuideStore } from "~/stores/hifzGuideStore";
import { useReciterPicks } from "~/composables/useReciterPicks";
import { getReciterShortNameTh, getReciterStyleTh } from "~/data/reciter-names-th";
import PlayerSettingRow from "~/components/reading/player/PlayerSettingRow.vue";
import ReciterPicker from "~/components/reading/player/ReciterPicker.vue";
import ReciterQuickPicks from "~/components/reading/player/ReciterQuickPicks.vue";

/** The mushaf page the reader is on, offered as a play range */
const props = defineProps<{ pageRange?: LoopRange | null }>();
const emit = defineEmits<{ toggleThai: []; close: [] }>();

const recitation = useRecitationStore();
const {
  reciterId,
  reciters,
  chapter,
  playbackRate,
  repeatCount,
  pauseSeconds,
  loopMode,
  loopRange,
  rangeCount,
  followAlong,
  translationAudio,
} = storeToRefs(recitation);
const hifzGuide = useHifzGuideStore();

// Mounted each time the settings open, so it starts on the root view
const view = ref<"root" | "reciter">("root");
onMounted(() => recitation.fetchReciters());

// Switching views unmounts the focused control; focus must stay inside the dialog for Escape and Tab
const backRef = ref<HTMLButtonElement | null>(null);
const reciterRowRef = ref<HTMLButtonElement | null>(null);
watch(view, async (v) => {
  await nextTick();
  if (v === "reciter" && document.activeElement?.tagName !== "INPUT") backRef.value?.focus({ preventScroll: true });
  else if (v === "root") reciterRowRef.value?.focus({ preventScroll: true });
});

const reciter = computed(() => reciters.value.find((x) => x.id === reciterId.value));

const { quickReciters, pickReciter } = useReciterPicks();
function quickPick(id: number) {
  pickReciter(id);
  // The tapped chip leaves the row
  reciterRowRef.value?.focus({ preventScroll: true });
}

const speedOptions = PLAYBACK_SPEEDS.map((v) => ({ value: v as number, label: `${v}×` }));
const repeatOptions = REPEAT_OPTIONS.map((v) => ({ value: v as number, label: v === 1 ? "ไม่อ่านซ้ำ" : `${v} ครั้ง` }));
const pauseOptions = Array.from({ length: MAX_PAUSE_SECONDS + 1 }, (_, i) => ({
  value: i,
  label: i === 0 ? "ไม่เว้น" : `${i} วิ`,
}));

// The locked range while it plays; otherwise the page being read
const offeredRange = computed<LoopRange | null>(() => (loopMode.value === "range" && loopRange.value) || props.pageRange || null);
const loopOptions = computed(() => [
  { value: "off", label: "ต่อเนื่อง" },
  ...(offeredRange.value ? [{ value: "range", label: ayahRangeLabel(offeredRange.value.start, offeredRange.value.end, Number(offeredRange.value.start.split(":")[0]) !== chapter.value) }] : []),
  { value: "surah", label: "วนทั้งซูเราะห์" },
]);
const countOptions = RANGE_COUNTS.map((v) => ({ value: v as number, label: v === 0 ? "ไม่หยุด" : `${v} รอบ` }));

const labelOf = (options: { value: string | number; label: string }[], value: string | number) =>
  options.find((o) => o.value === value)?.label ?? "";
const loopLabel = computed(() => {
  const label = labelOf(loopOptions.value, loopMode.value);
  return loopMode.value === "range" ? `${label} · ${labelOf(countOptions, rangeCount.value)}` : label;
});

// One at a time, so the sheet stays short
const openRow = ref<"repeat" | "range" | "pause" | null>(null);
function toggleRow(row: "repeat" | "range" | "pause", open: boolean) {
  openRow.value = open ? row : null;
}
const lockedNote = computed(() => (hifzGuide.looping ? "ปิดไว้ระหว่างฝึกท่องจำ" : undefined));

function setLoop(value: string | number) {
  const mode = value as LoopMode;
  // Plays from the range start in this tap: leaving the playing position out of it would count a round never played
  if (mode === "range") {
    if (offeredRange.value) recitation.playRange(offeredRange.value);
  }
  else recitation.setLoopMode(mode);
}

const switches = computed(() => [
  ...(recitation.translationAudioEnabled
    ? [{ key: "thai", title: "เสียงอ่านคำอธิบายภาษาไทย", sub: "ฟังอัล-มุคตะศ็อรต่อจากแต่ละอายะห์", on: translationAudio.value === "mukhtasar" }]
    : []),
  { key: "follow", title: "เลื่อนหน้าตามเสียงอ่าน", sub: "อายะห์ที่กำลังฟังอยู่บนจอเสมอ", on: followAlong.value },
]);
</script>

<template>
  <div class="flex flex-col">
    <div class="flex min-h-11 items-center">
      <template v-if="view === 'reciter'">
        <button
          ref="backRef"
          type="button"
          aria-label="กลับไปที่ตั้งค่าเสียงอ่าน"
          class="-ml-2.5 flex size-11 items-center justify-center text-on-dark-muted focus-visible:outline-2 focus-visible:outline-neon"
          @click="view = 'root'"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h2 class="flex-1 text-base font-bold">เลือกผู้อ่าน</h2>
      </template>
      <h2 v-else class="flex-1 text-base font-bold">ตั้งค่าเสียงอ่าน</h2>
      <button
        type="button"
        aria-label="ปิด"
        class="-mr-2.5 flex size-11 items-center justify-center text-on-dark-muted focus-visible:outline-2 focus-visible:outline-neon"
        @click="emit('close')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>

    <ReciterPicker v-if="view === 'reciter'" class="pb-2" @picked="view = 'root'" />

    <div v-else class="flex flex-col">
      <button
        ref="reciterRowRef"
        type="button"
        class="mb-1 mt-2 flex min-h-[72px] items-center gap-3 rounded-xl bg-white/8 px-3 py-3 text-left transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-neon"
        @click="view = 'reciter'"
      >
        <span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-neon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.45]">
          <span class="text-xs text-on-dark-muted">ผู้อ่าน<template v-if="reciter && reciter.style !== 'Murattal'"> · {{ getReciterStyleTh(reciter) }}</template></span>
          <span class="truncate text-lg font-semibold text-white">{{ reciter ? getReciterShortNameTh(reciter) : "" }}</span>
        </span>
        <span class="-mr-1 shrink-0 text-[13px] text-on-dark-muted">ทั้งหมด</span>
        <svg class="shrink-0 text-on-dark-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </button>
      <ReciterQuickPicks :reciters="quickReciters" class="mb-1" @pick="quickPick" />

      <div class="flex flex-col gap-2 border-b border-white/10 py-3">
        <span class="text-sm">ความเร็ว</span>
        <UiSegmented
          dark
          kind="radio"
          aria-label="ความเร็ว"
          :options="speedOptions"
          :model-value="playbackRate"
          @update:model-value="recitation.setPlaybackRate(Number($event))"
        />
      </div>

      <PlayerSettingRow
        label="อ่านซ้ำแต่ละอายะห์"
        :value="labelOf(repeatOptions, repeatCount)"
        :changed="repeatCount !== 1"
        :locked-note="lockedNote"
        :open="openRow === 'repeat'"
        @update:open="toggleRow('repeat', $event)"
      >
        <UiSegmented
          dark
          kind="radio"
          aria-label="อ่านซ้ำแต่ละอายะห์"
          :options="repeatOptions"
          :model-value="repeatCount"
          @update:model-value="recitation.setRepeatCount(Number($event))"
        />
      </PlayerSettingRow>

      <PlayerSettingRow
        label="ช่วงที่ฟัง"
        :value="loopLabel"
        :changed="loopMode !== 'off'"
        :locked-note="lockedNote"
        :open="openRow === 'range'"
        @update:open="toggleRow('range', $event)"
      >
        <UiSegmented
          dark
          kind="radio"
          aria-label="ช่วงที่ฟัง"
          :options="loopOptions"
          :model-value="loopMode"
          @update:model-value="setLoop"
        />
        <template v-if="loopMode === 'range'">
          <span class="text-xs text-on-dark-muted">จำนวนรอบ</span>
          <UiSegmented
            dark
            kind="radio"
            aria-label="จำนวนรอบ"
            :options="countOptions"
            :model-value="rangeCount"
            @update:model-value="recitation.setRangeCount(Number($event))"
          />
        </template>
      </PlayerSettingRow>

      <PlayerSettingRow
        label="เว้นระหว่างอายะห์"
        :value="labelOf(pauseOptions, pauseSeconds)"
        :changed="pauseSeconds !== 0"
        :open="openRow === 'pause'"
        @update:open="toggleRow('pause', $event)"
      >
        <UiSegmented
          dark
          kind="radio"
          aria-label="เว้นระหว่างอายะห์"
          :options="pauseOptions"
          :model-value="pauseSeconds"
          @update:model-value="recitation.setPauseSeconds(Number($event))"
        />
      </PlayerSettingRow>

      <button
        v-for="(s, i) in switches"
        :key="s.key"
        type="button"
        role="switch"
        :aria-checked="s.on"
        class="flex min-h-[60px] items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-neon"
        :class="i < switches.length - 1 && 'border-b border-white/10'"
        @click="s.key === 'thai' ? emit('toggleThai') : recitation.setFollowAlong(!followAlong)"
      >
        <span class="flex flex-1 flex-col leading-[1.45]">
          <span class="text-sm">{{ s.title }}</span>
          <span class="text-xs text-on-dark-muted">{{ s.sub }}</span>
        </span>
        <span
          aria-hidden="true"
          class="relative h-7 w-12 shrink-0 rounded-full transition-colors"
          :class="s.on ? 'bg-neon' : 'bg-white/20'"
        >
          <span
            class="absolute top-[3px] size-[22px] rounded-full transition-[left] motion-reduce:transition-none"
            :class="s.on ? 'left-[23px] bg-night' : 'left-[3px] bg-white'"
          />
        </span>
      </button>
    </div>
  </div>
</template>
