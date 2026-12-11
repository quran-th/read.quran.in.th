<script setup lang="ts">
import type { AyahTopic } from "~/composables/useAyahTopics";
import { useQuranStore } from "~/stores/quranStore";

const open = defineModel<boolean>("open", { required: true });

defineProps<{ currentSurahId?: number; currentPage?: number; mode?: "verse" | "mushaf"; topics?: AyahTopic[]; currentAyah?: number | null }>();
defineEmits<{ navigate: [path: string] }>();

const panel = ref<HTMLElement | null>(null);
const back = ref<HTMLElement | null>(null);
const topicsSurah = ref<number | null>(null);
const { surahs } = storeToRefs(useQuranStore());
const topicsName = computed(() => surahs.value.find((s) => s.id === topicsSurah.value)?.name_thai ?? "");

function close() {
  open.value = false;
}

function leaveTopics() {
  const surah = topicsSurah.value;
  topicsSurah.value = null;
  nextTick(() => panel.value?.querySelector<HTMLElement>(`[data-topics-for="${surah}"]`)?.focus());
}

// Escape backs out of a surah's topics before it closes the sheet
function onEscape() {
  if (topicsSurah.value !== null) leaveTopics();
  else close();
}

watch(topicsSurah, (surah, prev) => {
  if (surah !== null && prev === null) nextTick(() => back.value?.focus());
});
watch(open, (on) => {
  if (!on) topicsSurah.value = null;
});

useScrollLock(open);
useFocusTrap(panel, open);
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[100] md:flex md:items-center md:justify-center md:p-6" @keydown.esc="onEscape">
      <div class="absolute inset-0 hidden bg-night/30 md:block" aria-hidden="true" @click="close" />
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        aria-label="ไปที่"
        class="relative flex h-full w-full flex-col bg-canvas font-sans md:h-[min(720px,80dvh)] md:max-w-[640px] md:overflow-hidden md:rounded-[20px] md:shadow-[0_24px_64px_rgba(17,20,24,0.24)]"
      >
        <header v-if="topicsSurah !== null" class="grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-1 px-2 pb-1 pt-2">
          <button
            ref="back"
            type="button"
            class="flex h-11 items-center gap-0.5 justify-self-start rounded-xl pr-3 pl-1.5 text-[15px] font-medium text-accent focus-visible:outline-2 focus-visible:outline-accent"
            @click="leaveTopics"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            ซูเราะห์
          </button>
          <h1 class="m-0 truncate text-center text-[17px] font-bold">{{ topicsName }}</h1>
        </header>
        <header v-else class="flex items-center gap-1 px-2 pb-1 pt-2">
          <UiIconButton aria-label="ปิด" class="text-fg" @click="close">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </UiIconButton>
          <h1 class="m-0 flex-1 text-[17px] font-bold">ไปที่</h1>
        </header>
        <GotoGoToPicker
          v-model:topics-surah="topicsSurah"
          class="min-h-0 flex-1"
          :current-surah-id="currentSurahId"
          :current-page="currentPage"
          :mode="mode"
          :topics="topics"
          :current-ayah="currentAyah"
          @navigate="(p) => { $emit('navigate', p); close(); }"
        />
      </div>
    </div>
  </Teleport>
</template>
