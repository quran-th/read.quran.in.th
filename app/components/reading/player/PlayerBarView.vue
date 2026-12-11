<script setup lang="ts">
import PlayerEqualizer from "~/components/reading/player/PlayerEqualizer.vue";

const props = withDefaults(
  defineProps<{
    variant?: "full" | "mini";
    playing: boolean;
    loading?: boolean;
    surahName: string;
    surahMeaning?: string;
    /** "อายะห์ 2", "คำอธิบาย · อายะห์ 2", or a state line ("กำลังโหลด…") when `leadMuted` */
    lead: string;
    leadMuted?: boolean;
    reciter: string;
    elapsedMs: number;
    durationMs: number;
    settingsOpen?: boolean;
    /** Inside a card that draws the surface and shadow */
    flat?: boolean;
    /** A play range finished: the play button replays it */
    ended?: boolean;
  }>(),
  { variant: "full", loading: false, surahMeaning: "", leadMuted: false, settingsOpen: false, flat: false, ended: false },
);

defineEmits<{ toggle: []; prev: []; next: []; settings: []; locate: [] }>();

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const elapsed = computed(() => clock(props.elapsedMs));
const duration = computed(() => clock(props.durationMs));
const percent = computed(() =>
  props.durationMs > 0 ? Math.min(100, (props.elapsedMs / props.durationMs) * 100) : 0,
);
const progressLabel = computed(() => `เล่นไปแล้ว ${elapsed.value} จาก ${duration.value}`);
const playLabel = computed(() => (props.loading ? "กำลังโหลด" : props.ended ? "ฟังอีกครั้ง" : props.playing ? "หยุดชั่วคราว" : "เล่นต่อ"));
const leadClass = computed(() =>
  props.leadMuted ? "font-normal text-on-dark-muted" : props.playing ? "font-semibold text-neon" : "font-semibold text-on-dark-muted",
);
// 40px icons get a 44px hit area without changing the drawing
const iconButton =
  "relative flex size-10 shrink-0 items-center justify-center rounded-full text-white before:absolute before:-inset-0.5 focus-visible:outline-2 focus-visible:outline-neon";
</script>

<template>
  <div
    class="relative overflow-hidden text-white"
    :class="[
      variant === 'full' ? 'py-2.5 pl-3.5 pr-2' : 'flex items-center gap-3 pb-2.5 pl-3.5 pr-2 pt-2',
      !flat && 'rounded-[14px] bg-night shadow-[0_10px_30px_rgba(17,20,24,0.25)]',
    ]"
  >
    <template v-if="variant === 'mini'">
      <PlayerEqualizer :playing="playing" />
      <button
        type="button"
        class="flex min-w-0 flex-1 flex-col text-left leading-[1.4] focus-visible:outline-2 focus-visible:outline-neon"
        title="ไปที่อายะห์ที่กำลังฟัง"
        @click="$emit('locate')"
      >
        <span class="truncate text-sm font-semibold">
          {{ surahName }} <span v-if="surahMeaning" class="font-normal text-on-dark-muted">{{ surahMeaning }}</span>
        </span>
        <span class="flex min-w-0 text-xs text-on-dark-muted">
          <span class="shrink-0" :class="leadClass">{{ lead }}</span>
          <span v-if="reciter" class="min-w-0 truncate">&nbsp;· {{ reciter }}</span>
        </span>
      </button>
      <button
        type="button"
        aria-label="ตั้งค่าเสียงอ่าน"
        aria-haspopup="dialog"
        :aria-expanded="settingsOpen"
        :class="iconButton"
        @click="$emit('settings')"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></svg>
      </button>
      <button
        type="button"
        :aria-label="playLabel"
        class="relative flex size-10 shrink-0 items-center justify-center rounded-full text-night before:absolute before:-inset-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
        :class="playing ? 'bg-neon shadow-[0_0_16px_var(--color-neon-glow)]' : 'bg-white'"
        @click="$emit('toggle')"
      >
        <svg v-if="loading" class="size-3.5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
        <svg v-else-if="ended" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
        <svg v-else-if="playing" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
        <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      </button>
      <span role="img" :aria-label="progressLabel" class="absolute inset-x-3.5 bottom-1 h-0.5 rounded-[1px] bg-white/15">
        <span
          class="block h-0.5 rounded-[1px] transition-[width] duration-200 ease-linear motion-reduce:transition-none"
          :class="playing ? 'bg-neon' : 'bg-on-dark-muted'"
          :style="{ width: `${percent}%` }"
        />
      </span>
    </template>

    <template v-else>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 text-left leading-[1.4] focus-visible:outline-2 focus-visible:outline-neon"
          title="ไปที่อายะห์ที่กำลังฟัง"
          @click="$emit('locate')"
        >
          <PlayerEqualizer :playing="playing" size="sm" class="row-span-2 mt-[5px]" />
          <span class="min-w-0 truncate text-[15px] font-semibold">
            {{ surahName }} <span v-if="surahMeaning" class="font-normal text-on-dark-muted">{{ surahMeaning }}</span>
          </span>
          <span class="flex min-w-0 text-xs text-on-dark-muted">
            <span class="shrink-0" :class="leadClass">{{ lead }}</span>
            <span v-if="reciter" class="min-w-0 truncate">&nbsp;· {{ reciter }}</span>
          </span>
        </button>
        <button type="button" aria-label="อายะห์ก่อนหน้า" :class="iconButton" @click="$emit('prev')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 6v12l-9-6zM6 6h2v12H6z" /></svg>
        </button>
        <button
          type="button"
          :aria-label="playLabel"
          class="flex size-11 shrink-0 items-center justify-center rounded-full text-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
          :class="playing ? 'bg-neon shadow-[0_0_16px_var(--color-neon-glow)]' : 'bg-white'"
          @click="$emit('toggle')"
        >
          <svg v-if="loading" class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
          <svg v-else-if="ended" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
          <svg v-else-if="playing" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </button>
        <button type="button" aria-label="อายะห์ถัดไป" :class="iconButton" @click="$emit('next')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6v12l9-6zM16 6h2v12h-2z" /></svg>
        </button>
        <button
          type="button"
          aria-label="ตั้งค่าเสียงอ่าน"
          aria-haspopup="dialog"
          :aria-expanded="settingsOpen"
          :class="iconButton"
          @click="$emit('settings')"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></svg>
        </button>
      </div>
      <div class="mt-1.5 flex items-center gap-2.5 pr-1.5 text-[11px] tabular-nums text-on-dark-muted">
        <span>{{ elapsed }}</span>
        <div role="img" :aria-label="progressLabel" class="h-1 flex-1 rounded-sm bg-white/15">
          <div
            class="h-1 rounded-sm transition-[width] duration-200 ease-linear motion-reduce:transition-none"
            :class="playing ? 'bg-neon shadow-[0_0_8px_var(--color-neon-glow)]' : 'bg-on-dark-muted'"
            :style="{ width: `${percent}%` }"
          />
        </div>
        <span>{{ duration }}</span>
      </div>
    </template>
  </div>
</template>
