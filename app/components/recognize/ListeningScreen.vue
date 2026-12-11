<script setup lang="ts">
import { RECORDER_MAX_SECONDS, RECORDER_MIN_SECONDS } from "~/composables/useRecorder";

const props = defineProps<{
  elapsed: number;
  level: number;
  canStop: boolean;
  encoding: boolean;
  searching: boolean;
}>();
const emit = defineEmits<{ cancel: []; stop: [] }>();

const panel = ref<HTMLElement | null>(null);
const shown = ref(false);
const reduceMotion = import.meta.client && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clock = computed(() => `0:${String(Math.floor(props.elapsed)).padStart(2, "0")}`);
const remaining = computed(() => Math.max(1, Math.ceil(RECORDER_MIN_SECONDS - props.elapsed)));

useScrollLock(shown);
useFocusTrap(panel, shown);
onMounted(() => { shown.value = true; });
onBeforeUnmount(() => { shown.value = false; });
</script>

<template>
  <Teleport to="body">
    <div
      ref="panel"
      role="dialog"
      aria-modal="true"
      aria-label="กำลังฟัง"
      class="fixed inset-0 z-[110] flex flex-col bg-canvas px-5 pt-[max(12px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] text-fg"
      @keydown.esc="emit('cancel')"
    >
      <div class="flex justify-end">
        <UiIconButton aria-label="ยกเลิก" class="text-fg" @click="emit('cancel')">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </UiIconButton>
      </div>

      <div class="flex flex-1 flex-col items-center justify-center gap-6 text-center" aria-live="polite">
        <template v-if="searching">
          <div class="size-40 rounded-full bg-accent-tint" aria-hidden="true" />
          <p class="text-lg font-semibold">กำลังค้นหา…</p>
        </template>
        <template v-else>
          <div class="relative flex size-56 items-center justify-center" aria-hidden="true">
            <span
              v-if="!reduceMotion"
              class="absolute inset-0 rounded-full bg-accent/15 transition-transform duration-100"
              :style="{ transform: `scale(${0.55 + level * 0.45})` }"
            />
            <span class="size-32 rounded-full bg-accent" />
            <svg class="absolute text-on-accent" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </div>
          <div
            v-if="reduceMotion"
            class="h-2 w-48 overflow-hidden rounded-full bg-surface-2"
            role="meter"
            aria-label="ระดับเสียง"
            :aria-valuenow="Math.round(level * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div class="h-full rounded-full bg-accent" :style="{ width: `${level * 100}%` }" />
          </div>
          <p class="text-4xl font-semibold tabular-nums text-accent">{{ clock }} <span class="text-base font-normal text-fg-muted">/ 0:{{ RECORDER_MAX_SECONDS }}</span></p>
          <p class="max-w-[280px] text-sm text-fg-2">
            {{ canStop ? 'พอแล้ว กดค้นหาได้เลย หรือฟังต่อก็ได้' : `ฟังต่ออีกนิด… อีกราว ${remaining} วินาทีจะแม่นขึ้น` }}
          </p>
        </template>
      </div>

      <div class="mx-auto w-full max-w-[560px]">
        <button
          v-if="!searching"
          type="button"
          :disabled="!canStop || encoding"
          class="min-h-12 w-full rounded-full bg-fg text-sm font-medium text-canvas disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          @click="emit('stop')"
        >
          หยุดและค้นหา
        </button>
      </div>
    </div>
  </Teleport>
</template>
