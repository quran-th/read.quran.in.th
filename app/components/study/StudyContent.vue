<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { QuranWord } from "~/types/quran";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useQuranStore } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { stripBismillah, translationParts } from "~/composables/useAyahActions";
import { parseVerseKey, useStudyContent, useStudyWords, type StudyTab } from "~/composables/useStudyContent";

const props = withDefaults(
  defineProps<{
    /** 'S:A' */
    verseKey: string;
    variant?: "sheet" | "panel";
    /** The host already draws the title and close button (the reader's side panel frame) */
    hideHeader?: boolean;
  }>(),
  { variant: "panel", hideHeader: false },
);

const emit = defineEmits<{ close: [] }>();

const tab = defineModel<StudyTab>("tab", { default: "tafsir" });

const TABS: { value: StudyTab; label: string }[] = [
  { value: "tafsir", label: "อรรถาธิบาย" },
  { value: "related", label: "เกี่ยวข้อง" },
  { value: "asbab", label: "อัสบาบุนนุซูล" },
  { value: "topics", label: "หัวข้อเนื้อหา" },
  { value: "note", label: "บันทึก" },
];

const idPrefix = computed(() => `study-${props.variant}`);
const parsed = computed(() => parseVerseKey(props.verseKey));

const quranStore = useQuranStore();
const { isQcf } = storeToRefs(useFontSettingsStore());
const { mukhtasarSourceId } = storeToRefs(useReaderSettingsStore());

const { ayah, tafsir, status, reload } = useStudyContent(() => props.verseKey);
const { words, isFontLoaded } = useStudyWords(() => props.verseKey);

const surahName = computed(() => quranStore.surahs.find((s) => s.id === parsed.value?.surah)?.name_thai ?? "");
const translation = computed(() => ayah.value?.translation ?? null);
const translationText = computed(() => translationParts(translation.value?.text ?? ""));

// Glyph spans are invisible until their page font loads: keep the plain text up until then
function glyphsReady(list: QuranWord[]) {
  if (!list.length) return false;
  if (!isQcf.value) return true;
  return list.every((w) => isFontLoaded(w.page_number));
}

const tabsScroller = ref<HTMLElement | null>(null);
watch(tab, async (value) => {
  await nextTick();
  tabsScroller.value
    ?.querySelector(`#${idPrefix.value}-tab-${value}`)
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
});

const showReport = ref(false);
// Mount the modal on first open only
const hasOpenedReport = ref(false);
function openReport() {
  hasOpenedReport.value = true;
  showReport.value = true;
}
const reportVerse = computed(() => ({
  verseNumber: parsed.value?.ayah ?? 0,
  content: ayah.value?.arabic ?? "",
  translation: tafsir.value?.text ?? "",
  footnotes: tafsir.value?.footnotes ?? [],
}));
</script>

<template>
  <section
    :aria-label="`ศึกษาอายะห์ ${verseKey}`"
    class="flex min-h-0 flex-col bg-canvas text-fg"
    :class="variant === 'sheet' ? 'h-[calc(85dvh-48px-env(safe-area-inset-bottom))]' : 'h-full'"
  >
    <header v-if="!hideHeader" class="flex min-h-11 shrink-0 items-center gap-2.5" :class="variant === 'panel' ? 'px-5 pt-4' : ''">
      <UiAyahPill :ayah-key="verseKey" tint />
      <h2 class="min-w-0 flex-1 truncate text-[17px] font-bold">
        <span class="sr-only">ศึกษา อายะห์ {{ verseKey }} </span>{{ surahName }}
      </h2>
      <UiIconButton aria-label="ปิดแผงศึกษา" class="-mr-2.5 shrink-0" @click="emit('close')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </UiIconButton>
    </header>

    <div data-study-scroll class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto overscroll-contain" :class="variant === 'panel' ? 'px-5 pb-6' : 'pb-4'">
      <div class="flex flex-col gap-2 border-b border-hairline pt-1 pb-4">
        <div v-if="parsed" class="min-h-14" :class="!isQcf && '[&_[data-end]]:text-accent'">
          <QuranVerseText
            v-if="glyphsReady(words)"
            class="justify-start!"
            :words="words"
            :is-font-loaded="isFontLoaded"
          />
          <!-- Plain text only until the word glyphs and their page fonts arrive -->
          <p
            v-else-if="ayah"
            dir="rtl"
            lang="ar"
            class="text-right font-arabic text-[calc(1.7rem*var(--reader-scale,1))] leading-[2.5] text-fg"
          >
            {{ stripBismillah(ayah.arabic, ayah.surah, ayah.ayah) }}
          </p>
        </div>
        <template v-if="translation">
          <p class="font-reading text-[length:var(--thai-size,17px)] leading-[1.7] text-fg-2">
            <template v-for="(part, index) in translationText" :key="index">
              <sup v-if="part.type === 'footnote'" class="px-0.5 text-[11px] font-bold text-accent">{{ part.value }}</sup>
              <template v-else>{{ part.value }}</template>
            </template>
          </p>
          <ol
            v-if="translation.footnotes.length"
            class="flex flex-col gap-1 font-reading text-[length:calc(var(--thai-size,17px)*0.82)] leading-[1.7] text-fg-muted"
          >
            <li v-for="fn in translation.footnotes" :key="fn.number">
              <span class="font-semibold text-accent">{{ fn.number }}.</span>
              {{ fn.text }}
            </li>
          </ol>
          <p class="text-xs text-fg-muted">— {{ translation.sourceName }}</p>
        </template>
      </div>

      <div
        ref="tabsScroller"
        class="sticky top-0 z-[1] -mx-1 overflow-x-auto bg-canvas px-1 py-2.5 [scrollbar-width:none]"
      >
        <UiSegmented
          v-model="tab"
          :options="TABS"
          aria-label="ชั้นความรู้"
          size="lg"
          :id-prefix="idPrefix"
          class="w-max min-w-full grid-cols-[repeat(5,auto)]! [&_button]:px-3 [&_button]:whitespace-nowrap"
        />
      </div>

      <div
        v-for="t in TABS"
        v-show="tab === t.value"
        :id="`${idPrefix}-panel-${t.value}`"
        :key="t.value"
        role="tabpanel"
        :aria-labelledby="`${idPrefix}-tab-${t.value}`"
        class="pt-1.5"
      >
        <template v-if="tab === t.value">
          <StudyTafsir
            v-if="t.value === 'tafsir'"
            :tafsir="tafsir"
            :status="status"
            :id-prefix="idPrefix"
            @report="openReport"
            @retry="reload"
          />
          <StudyPending v-else-if="t.value === 'related'" title="อายะห์ที่เกี่ยวข้อง" />
          <StudyPending v-else-if="t.value === 'asbab'" title="อัสบาบุนนุซูล (เหตุแห่งการประทาน)" />
          <StudyPending v-else-if="t.value === 'topics'" title="หัวข้อเนื้อหา" />
          <StudyNote v-else :verse-key="verseKey" :id-prefix="idPrefix" />
        </template>
      </div>
    </div>

    <LazyReadingReportModal
      v-if="hasOpenedReport && parsed"
      :visible="showReport"
      :verse="reportVerse"
      :surah-number="parsed.surah"
      :surah-name="surahName"
      :source-id="mukhtasarSourceId"
      @update:visible="showReport = $event"
    />
  </section>
</template>
