<script setup lang="ts">
import { provideLockedQuranFont } from "~/composables/useQuranFont";
import { QuranFont, type QuranWord } from "~/types/quran";

/**
 * One ayah in the QPC Hafs text font through the reader's own word pipeline, end-of-ayah ornament included.
 * For surfaces outside the reader (landing, search) that must not depend on the reader's font setting or per-page glyph fonts.
 */
defineProps<{
  words?: QuranWord[];
  /** Plain text for the moment the word records are not there yet or failed to load */
  fallback: string;
}>();

provideLockedQuranFont(QuranFont.QPCHafs);
</script>

<template>
  <QuranVerseText v-if="words?.length" :words="words" :is-font-loaded="() => true" class="gap-x-[0.3em]! [&_[data-end]]:text-accent" />
  <span v-else dir="rtl" lang="ar" class="block text-right" style="font-family: UthmanicHafs, serif">{{ fallback }}</span>
</template>
