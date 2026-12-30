<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";

/** mushaf: opens the juz on its Mushaf page instead of in the verse reader */
const props = defineProps<{ surahs: Surah[]; currentPage?: number; mushaf?: boolean }>();
defineEmits<{ navigate: [] }>();

const currentJuz = computed(() => (props.currentPage ? juzOfPage(props.currentPage) : undefined));
const rows = computed(() => JUZ_STARTS.map((start, i) => {
  const name = props.surahs.find((s) => s.id === start.surah)?.name_thai ?? `ซูเราะห์ ${start.surah}`;
  return {
    juz: i + 1,
    start: `${name} ${start.surah}:${start.ayah}`,
    to: props.mushaf ? `/page/${juzStartPage(i + 1)}?ayah=${start.surah}:${start.ayah}` : juzPath(i + 1),
  };
}));
</script>

<template>
  <ol class="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
    <li v-for="row in rows" :key="row.juz">
      <NuxtLink
        :to="row.to"
        :aria-current="row.juz === currentJuz ? 'page' : undefined"
        class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-2.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        :class="row.juz === currentJuz ? 'bg-surface font-semibold text-accent' : 'text-fg-2'"
        @click="$emit('navigate')"
      >
        <span class="shrink-0 tabular-nums">ญุซ {{ row.juz }}</span>
        <span class="min-w-0 flex-1 truncate text-right text-xs font-normal text-fg-muted tabular-nums">{{ row.start }}</span>
      </NuxtLink>
    </li>
  </ol>
</template>
