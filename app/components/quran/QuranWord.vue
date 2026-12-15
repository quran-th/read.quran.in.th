<script setup lang="ts">
/**
 * QuranWord — renders a single word with char-type awareness.
 *
 * Switches between GlyphWord (QCF per-page fonts) and TextWord (Unicode text
 * fonts) based on the active font (useQuranFont).
 *
 * Font scaling is handled by the parent container (MushafLine applies
 * scale classes from mushaf-scales.css; VerseText can use its own scaling).
 */
import { computed, inject } from 'vue'
import { storeToRefs } from 'pinia'
import type { QuranWord } from '~/types/quran'
import { getWordTextField } from '~/types/quran'
import { useQuranFont } from '~/composables/useQuranFont'
import { useRecitationStore } from '~/stores/recitationStore'
import { HIFZ_PAGE_KEY, SELECTED_VERSE_KEY } from '~/composables/selectedVerse'
import { useHifzStore } from '~/stores/hifzStore'

interface Props {
  word: QuranWord
  isFontLoaded: boolean
}

const props = defineProps<Props>()

const { quranFont, fontVersion, isQcf } = useQuranFont()

const { activeWordKey, activeVerseKey, status } = storeToRefs(useRecitationStore())
const isRecitationActive = computed(
  () => !!props.word.verse_key && activeWordKey.value === `${props.word.verse_key}:${props.word.position}`,
)
const selectedVerseKey = inject(SELECTED_VERSE_KEY, null)
const isSelected = computed(() => !!props.word.verse_key && selectedVerseKey?.value === props.word.verse_key)
const isGlowing = computed(
  () => props.word.char_type_name === 'end' && status.value === 'playing' && activeVerseKey.value === props.word.verse_key,
)

const hifz = useHifzStore()
const onHifzPage = inject(HIFZ_PAGE_KEY, false)
const hifzBlock = computed(() =>
  onHifzPage && hifz.isHifzColorEnabled ? hifz.blockFor(props.word.page_number, props.word.verse_key) : null,
)
const isMasked = computed(() => !!hifzBlock.value && hifz.isWordMasked(props.word.page_number, props.word))
// The recitation highlight keeps its own fill on top of the block colour
// With the colours on, a tap on a word hides or reveals its block, so the words read as a button
const isUnderTest = computed(() => !!hifzBlock.value)
// Square edges, like a Hafazan block, so the selected ayah reads as one band rather than word tiles
const showSelected = computed(() => isSelected.value && !isRecitationActive.value && !isGlowing.value && !isUnderTest.value)
const hifzClasses = computed(() => {
  const block = hifzBlock.value
  if (!block) return null
  return [
    block.block.color_token,
    isRecitationActive.value ? '' : 'hifz-fill',
    hifz.hoveredBlock === block.id ? 'hifz-hot' : '',
    isMasked.value ? 'hifz-masked' : '',
    hifz.focusBlocks && !hifz.focusBlocks.has(block.id) ? 'hifz-dim' : '',
  ]
})
</script>

<template>
  <div
    v-if="word.char_type_name !== 'pause'"
    class="quran-word transition-colors duration-150"
    :class="[
      { 'bg-amber-100 text-amber-900 dark:bg-amber-300/15 dark:text-amber-100': isRecitationActive, 'ayah-glow': isGlowing, 'ayah-selected': showSelected },
      hifzClasses ?? (showSelected ? '' : 'rounded-md'),
      isUnderTest ? 'cursor-pointer' : 'cursor-default',
    ]"
    :data-hifz-block="hifzBlock?.id"
    :data-verse-key="word.verse_key"
    :data-end="word.char_type_name === 'end' || undefined"
  >
    <!-- QCF glyph fonts: V1, V2, Tajweed V4 -->
    <QuranGlyphWord
      v-if="isQcf"
      :glyph-code="getWordTextField(word, quranFont)"
      :page-number="word.page_number"
      :font-version="fontVersion"
      :is-font-loaded="isFontLoaded"
    />

    <!-- Unicode text fonts: QPC Uthmani Hafs, IndoPak Nastaleeq -->
    <QuranTextWord v-else :text="getWordTextField(word, quranFont)" :quran-font="quranFont" />
  </div>
</template>

<style scoped>
.quran-word {
  display: inline-block;
}
</style>
