<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { QuranWord } from "~/types/quran";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import {
  useAyahActions,
  stripBismillah,
  translationParts as splitTranslation,
  type AyahVerse,
} from "~/composables/useAyahActions";

const props = defineProps<{
  /** One ayah, or consecutive ayahs sharing one Al-Mukhtasar explanation */
  verses: AyahVerse[];
  surahNumber: number;
  surahName?: string;
  getWords: (verseNumber: number) => QuranWord[];
  isFontLoaded: (pageNumber: number) => boolean;
  sourceId?: number;
  /** Source name, for the attribution line and copied text */
  sourceName?: string;
  isMukhtasar?: boolean;
  pageNumber?: number;
  studyEnabled?: boolean;
  /** This block's ayah is open in the study panel */
  studyActive?: boolean;
}>();

const emit = defineEmits<{ study: [verseNumber: number] }>();

const { isQcf } = storeToRefs(useFontSettingsStore());

const first = computed(() => props.verses[0]!);
const last = computed(() => props.verses[props.verses.length - 1]!);
const isGroup = computed(() => props.verses.length > 1);
const label = computed(() =>
  isGroup.value ? `${first.value.verseNumber}–${last.value.verseNumber}` : String(first.value.verseNumber),
);

// Glyph spans are invisible until their page font loads: keep the plain text up until then
function glyphsReady(words: QuranWord[]) {
  if (!words.length) return false;
  if (!isQcf.value) return true;
  return words.every((w) => props.isFontLoaded(w.page_number));
}

const parts = computed(() => splitTranslation(first.value.translation || ""));
const footnotes = computed(() => first.value.footnotes ?? []);
const hoveredFootnote = ref<string | null>(null);

const {
  isCopied,
  showReportModal,
  hasOpenedReport,
  showShareSheet,
  hasOpenedShare,
  reportHint,
  recitingVerse,
  isReciting,
  isPlaying,
  showReportHint,
  togglePlay,
  bookmark,
  bookmarkHexColor,
  showBookmarkEditor,
  hasOpenedBookmark,
  saveBookmark,
  openBookmark,
  removeBookmark,
  handleCopy,
  handleShare,
  preloadShare,
  openReport,
  versePage,
} = useAyahActions({
  verses: () => props.verses,
  surahNumber: () => props.surahNumber,
  surahName: () => props.surahName,
  sourceId: () => props.sourceId,
  sourceName: () => props.sourceName,
  words: () => props.getWords(first.value.verseNumber),
  pageNumber: () => props.pageNumber,
  enableRecitation: () => true,
});

// Long explanations clamp on phones; the toggle sits in the attribution row so showing it moves nothing
const expanded = ref(false);
const overflows = ref(false);
const textEl = ref<HTMLElement | null>(null);
let stopObserving: (() => void) | null = null;

function setTextEl(el: unknown) {
  textEl.value = el instanceof HTMLElement ? el : null;
}

onMounted(() => {
  const el = textEl.value;
  if (!el) return;
  stopObserving = observeOverflow(el, () => {
    overflows.value = el.scrollHeight > el.clientHeight + 1;
  });
});

onBeforeUnmount(() => stopObserving?.());
</script>

<template>
  <!-- content-visibility skips layout/paint for off-screen blocks in long surahs -->
  <article
    :id="isGroup ? undefined : `ayah-${first.verseNumber}`"
    :aria-label="`อายะห์ ${label}`"
    class="relative mt-2 px-3 py-4 [contain-intrinsic-size:auto_440px] [content-visibility:auto]"
    :class="isReciting ? 'rounded-2xl bg-playing ring-1 ring-playing-ring ring-inset' : 'border-b border-hairline'"
  >
    <div
      v-for="(verse, i) in verses"
      :id="isGroup ? `ayah-${verse.verseNumber}` : undefined"
      :key="verse.verseNumber"
      :class="i > 0 && 'mt-2'"
    >
      <div class="mt-1 flex items-center gap-2">
        <UiAyahPill
          :ayah-key="`${surahNumber}:${verse.verseNumber}`"
          tint
          class="md:border-line md:bg-transparent md:text-fg"
        />
        <span
          v-if="isPlaying && recitingVerse === verse.verseNumber"
          class="flex items-center gap-1 text-xs font-semibold text-accent"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="9" width="3" height="10" rx="1" /><rect x="10.5" y="5" width="3" height="14" rx="1" /><rect x="17" y="11" width="3" height="8" rx="1" /></svg>
          กำลังฟัง
        </span>
        <span v-if="studyActive && i === 0" class="ml-auto hidden text-xs font-semibold text-fg md:inline">
          ข้อมูลบริบทอยู่ในช่องทางขวา →
        </span>
      </div>

      <div class="mt-2.5" :class="!isQcf && '[&_[data-end]]:text-accent'">
        <QuranVerseText
          v-if="glyphsReady(getWords(verse.verseNumber))"
          class="justify-start!"
          :words="getWords(verse.verseNumber)"
          :is-font-loaded="isFontLoaded"
        />
        <!-- Plain text only until the word glyphs and their page fonts arrive -->
        <p
          v-else
          dir="rtl"
          lang="ar"
          class="text-right font-arabic text-[calc(1.7rem*var(--reader-scale,1))] leading-[2.5] text-fg"
        >
          {{ stripBismillah(verse.content, surahNumber, verse.verseNumber) }}
        </p>
      </div>

      <template v-if="i === verses.length - 1">
        <div
          v-if="isGroup"
          class="mt-1.5 inline-flex rounded-md bg-surface-2 px-2.5 py-[3px] text-xs font-medium text-fg-2"
        >
          คำอธิบายรวม อายะห์ {{ label }}
        </div>

        <p
          :id="`tafsir-${surahNumber}-${first.verseNumber}`"
          :ref="setTextEl"
          class="mt-3 font-reading text-[length:var(--thai-size,16px)] leading-[1.75] text-fg-2"
          :class="!expanded && 'max-md:line-clamp-6'"
        >
          <template v-for="(part, index) in parts" :key="index">
            <sup
              v-if="part.type === 'footnote'"
              class="cursor-pointer rounded px-0.5 text-[11px] font-bold text-accent"
              :class="hoveredFootnote === part.value && 'bg-accent-tint'"
              @mouseenter="hoveredFootnote = part.value"
              @mouseleave="hoveredFootnote = null"
              @touchstart.passive="hoveredFootnote = part.value"
              @touchend="hoveredFootnote = null"
            >{{ part.value }}</sup>
            <ThaiText v-else :text="part.value" />
          </template>
        </p>

        <ol
          v-if="footnotes.length"
          class="mt-3 space-y-1 font-reading text-[length:calc(var(--thai-size,16px)*0.82)] leading-[1.7] text-fg-muted"
        >
          <li
            v-for="fn in footnotes"
            :key="fn.number"
            class="-ml-2 rounded-r-md border-l-2 py-1 pl-2 transition-colors"
            :class="hoveredFootnote === String(fn.number) ? 'border-accent bg-accent-tint text-fg' : 'border-transparent'"
            @mouseenter="hoveredFootnote = String(fn.number)"
            @mouseleave="hoveredFootnote = null"
            @touchstart.passive="hoveredFootnote = String(fn.number)"
            @touchend="hoveredFootnote = null"
          >
            <span class="font-semibold text-accent">{{ fn.number }}.</span> <ThaiText :text="fn.text" />
          </li>
        </ol>

        <div class="mt-1 flex min-h-9 items-center gap-3">
          <p class="flex-1 text-xs text-fg-muted">
            <template v-if="isMukhtasar">— ตัฟซีร อัล-มุคตะศ็อร (อธิบายความหมายสรุป)</template>
            <template v-else-if="sourceName">— {{ sourceName }}</template>
          </p>
          <button
            v-if="overflows || expanded"
            type="button"
            class="-my-1 h-11 min-w-11 shrink-0 text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent md:hidden"
            :aria-expanded="expanded"
            :aria-controls="`tafsir-${surahNumber}-${first.verseNumber}`"
            @click="expanded = !expanded"
          >
            {{ expanded ? "ย่อลง" : "อ่านเพิ่ม" }}
          </button>
        </div>

        <div class="relative mt-2 flex items-center gap-0.5">
          <UiPillButton v-if="studyEnabled" @click="emit('study', first.verseNumber)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z" /></svg>
            ศึกษา
          </UiPillButton>
          <span class="flex-1" />
          <UiIconButton
            :aria-label="isPlaying ? 'หยุดชั่วคราว' : 'ฟังเสียงอ่าน'"
            :class="isReciting && 'text-accent'"
            @click="togglePlay"
          >
            <svg v-if="isPlaying" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </UiIconButton>
          <UiIconButton
            :aria-label="bookmark ? 'ปรับที่คั่น' : 'คั่นอายะห์นี้'"
            aria-haspopup="dialog"
            :aria-expanded="showBookmarkEditor"
            @click="openBookmark"
          >
            <!-- Just the bookmark, filled in its colour; the mood icon shows in the library lists -->
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              :fill="bookmarkHexColor ?? 'none'"
              stroke="currentColor"
              :style="bookmarkHexColor && { color: `color-mix(in oklab, ${bookmarkHexColor} 70%, var(--color-fg))` }"
              stroke-width="1.8"
              stroke-linejoin="round"
              aria-hidden="true"
            ><path d="M6 3h12v18l-6-4-6 4z" /></svg>
          </UiIconButton>
          <UiIconButton
            :aria-label="isCopied ? 'คัดลอกแล้ว' : 'คัดลอก'"
            :class="isCopied && 'text-accent'"
            @click="handleCopy"
          >
            <svg v-if="isCopied" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
            <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></svg>
          </UiIconButton>
          <!-- Continue from this ayah in the page reader (the book layout where the screen allows it) -->
          <UiIconButton
            v-if="versePage"
            aria-label="อ่านต่อแบบเล่ม"
            :to="`/page/${versePage}?mode=book&ayah=${surahNumber}:${first.verseNumber}`"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14" /><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" /></svg>
          </UiIconButton>
          <UiIconButton aria-label="แชร์" @pointerdown="preloadShare" @click="handleShare">
            <UiShareIcon class="text-[18px]" />
          </UiIconButton>
          <UiIconButton
            aria-label="รายงานปัญหาคำแปล"
            :class="showReportHint && 'text-accent ring-2 ring-accent'"
            @click="openReport"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4h11l-1.5 4L16 12H5" /></svg>
          </UiIconButton>

          <Transition
            enter-from-class="translate-y-1 opacity-0"
            leave-to-class="translate-y-1 opacity-0"
            enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
            leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
          >
            <div
              v-if="showReportHint"
              role="status"
              class="absolute right-0 bottom-full z-10 mb-2 w-64 rounded-xl bg-night p-3 text-white shadow-xl dark:bg-surface-2"
            >
              <span class="absolute -bottom-1.5 right-4 size-3 rotate-45 bg-night dark:bg-surface-2" aria-hidden="true" />
              <p class="relative text-sm leading-relaxed">หากพบปัญหาเสียงอ่าน หรือคำแปล <span class="whitespace-nowrap">กดแจ้งได้เลยที่นี่</span></p>
              <div class="relative mt-2 flex justify-end">
                <button
                  type="button"
                  class="relative rounded-full bg-white/15 px-3 py-1 text-xs font-medium before:absolute before:-inset-2 before:content-[''] hover:bg-white/25"
                  @click="reportHint = false"
                >
                  รับทราบ
                </button>
              </div>
            </div>
          </Transition>
        </div>
      </template>
    </div>

    <LazyReadingReportModal
      v-if="hasOpenedReport"
      :visible="showReportModal"
      :verse="first"
      :surah-number="surahNumber"
      :surah-name="surahName"
      :source-id="sourceId"
      @update:visible="showReportModal = $event"
    />
    <LazyReadingAyahBookmarkSheet
      v-if="hasOpenedBookmark"
      :visible="showBookmarkEditor"
      :bookmark="bookmark"
      :surah-name="surahName"
      :surah-number="surahNumber"
      :ayah="first.verseNumber"
      @update:visible="showBookmarkEditor = $event"
      @save="saveBookmark"
      @remove="removeBookmark"
    />
    <LazyReadingShareAyahSheet
      v-if="hasOpenedShare"
      :visible="showShareSheet"
      :surah-number="surahNumber"
      :surah-name="surahName"
      :ayah="first.verseNumber"
      :source-id="sourceId"
      @update:visible="showShareSheet = $event"
    />
  </article>
</template>
