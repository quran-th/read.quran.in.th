<script setup lang="ts">
/**
 * SurahIndex — the Mushaf page's table of contents: set straight on the surround
 * beside the spread's sheet, or inside MushafSurahIndexOverlay on other layouts. The open surah is highlighted and scrolled into view.
 */
import { nextTick, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useQuranStore } from "~/stores/quranStore";
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";

const props = defineProps<{ currentSurah?: number }>();
const emit = defineEmits<{ select: [surah: number]; close: [] }>();

const quranStore = useQuranStore();
const { surahs } = storeToRefs(quranStore);
const list = ref<HTMLElement | null>(null);

function revealCurrent(behavior: ScrollBehavior) {
  const item = list.value?.querySelector<HTMLElement>('[aria-current="page"]');
  item?.scrollIntoView({ block: "center", behavior });
}

onMounted(async () => {
  if (surahs.value.length === 0) await quranStore.fetchSurahs();
  await nextTick();
  revealCurrent("instant");
});

watch(() => props.currentSurah, async () => {
  await nextTick();
  revealCurrent("smooth");
});
</script>

<template>
  <nav aria-label="สารบัญซูเราะห์" class="flex h-full flex-col text-ink">
    <div class="flex h-11 shrink-0 items-center justify-between pl-2.5">
      <span class="text-sm font-semibold text-ink-icon">สารบัญ</span>
      <button
        type="button"
        aria-label="ปิดสารบัญ"
        class="flex size-11 items-center justify-center rounded-lg text-ink-icon hover:bg-paper-tint focus-visible:outline-2 focus-visible:outline-sage-500"
        @click="emit('close')"
      >
        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
      </button>
    </div>
    <ol ref="list" class="scrollbar-dot m-0 min-h-0 flex-1 list-none overflow-y-auto p-0 pr-1 [mask-image:linear-gradient(to_bottom,transparent,#000_12px,#000_calc(100%-24px),transparent)]">
      <li v-for="surah in surahs" :key="surah.id">
        <button
          type="button"
          :aria-current="surah.id === currentSurah ? 'page' : undefined"
          class="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sage-500"
          :class="surah.id === currentSurah ? 'bg-sage-wash' : 'hover:bg-paper-tint'"
          @click="emit('select', surah.id)"
        >
          <span class="w-6 shrink-0 text-xs font-semibold tabular-nums text-sage-600">{{ surah.id }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm leading-5" :class="surah.id === currentSurah ? 'font-semibold text-ink' : 'text-ink-soft'">{{ surah.name_thai }}</span>
            <span class="block truncate text-[11px] leading-4 text-ink-muted">{{ surah.name_meaning_thai }}</span>
          </span>
          <span v-if="surah.id === currentSurah" class="sr-only">กำลังอ่าน</span>
          <span class="sr-only" lang="ar">{{ surah.name_arabic }}</span>
          <span aria-hidden="true" dir="rtl" class="shrink-0 font-[SurahNameV4] text-[22px] leading-none text-ink-soft">{{ getSurahNameGlyph(surah.id) }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>
