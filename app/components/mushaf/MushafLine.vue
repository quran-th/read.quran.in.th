<script setup lang="ts">
/**
 * MushafLine — renders one line of a Mushaf page.
 * Words are justified across the full width in RTL layout,
 * except for special pages (1-2) where they are centered.
 *
 * Font size, line height, and container width are driven by CSS variables
 * set on the parent MushafPageView via mushaf-scales.css classes.
 */
import { computed, inject } from 'vue'
import type { QuranWord } from '~/types/quran'
import { HIFZ_PAGE_KEY, SELECTED_VERSE_KEY } from '~/composables/selectedVerse'
import { useHifzStore } from '~/stores/hifzStore'

interface Props {
  words: QuranWord[]
  isFontLoaded: (pageNumber: number) => boolean
  centered?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ wordClick: [verseKey: string] }>()

// The space either side of a justified line takes the colour of the word beside it,
// so a block reads as one band across the column. Always rendered, so toggling never moves the words.
const hifz = useHifzStore()
const onHifzPage = inject(HIFZ_PAGE_KEY, false)
const selectedVerseKey = inject(SELECTED_VERSE_KEY, null)
function edgeClasses(word: QuranWord | undefined) {
  if (!onHifzPage || props.centered || !word) return null
  const ref = hifz.isHifzColorEnabled ? hifz.blockFor(word.page_number, word.verse_key) : null
  if (!ref) {
    return word.verse_key && selectedVerseKey?.value === word.verse_key
      ? { id: undefined, verseKey: word.verse_key, classes: ['ayah-selected'] }
      : null
  }
  return {
    id: ref.id,
    verseKey: word.verse_key,
    classes: [
      ref.block.color_token,
      'hifz-fill',
      hifz.hoveredBlock === ref.id ? 'hifz-hot' : '',
      hifz.focusBlocks && !hifz.focusBlocks.has(ref.id) ? 'hifz-dim' : '',
      'cursor-pointer',
    ],
  }
}
const startEdge = computed(() => edgeClasses(props.words.find(w => w.char_type_name !== 'pause')))
const endEdge = computed(() => edgeClasses(props.words.findLast(w => w.char_type_name !== 'pause')))
</script>

<template>
  <div class="mushaf-line" :class="{ 'mushaf-line--centered': centered }" dir="rtl">
    <span aria-hidden="true" class="flex-1" :class="startEdge?.classes" :data-hifz-block="startEdge?.id" :data-verse-key="startEdge?.verseKey" />
    <QuranWord
      v-for="word in words"
      :key="`${word.page_number}-${word.line_number}-${word.position}`"
      :word="word"
      :is-font-loaded="isFontLoaded(word.page_number)"
      @click="word.verse_key && emit('wordClick', word.verse_key)"
    />
    <span aria-hidden="true" class="flex-1" :class="endEdge?.classes" :data-hifz-block="endEdge?.id" :data-verse-key="endEdge?.verseKey" />
  </div>
</template>

<style scoped>
.mushaf-line {
  display: flex;
  justify-content: center;
  gap: 0;
  direction: rtl;
  text-align: right;
  /* A word with a pause mark holds a space; on a tight line the mark would drop to a row of its own */
  white-space: nowrap;
  font-size: var(--mushaf-font-size, 5.3vw);
  line-height: var(--mushaf-line-height, normal);
}

.mushaf-line--centered {
  justify-content: center;
}
</style>
