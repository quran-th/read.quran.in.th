<script setup lang="ts">
import { feature } from "~/composables/useTrack";
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { type ThemePreference, useReaderSettingsStore } from "~/stores/readerSettingsStore";
import {
  QuranFont,
  type FontCategory,
  type QuranWord,
  getWordTextField,
} from "~/types/quran";
import { useQcfFont } from "~/composables/useQcfFont";

withDefaults(
  defineProps<{
    /** The Mushaf page always renders in King Fahd V2, so the chosen font shows only elsewhere */
    mushafFontLocked?: boolean;
    /** Offers to replay the reader's first-visit tour */
    tourReplay?: boolean;
    /** Shows the row that hands over to the player settings sheet */
    playerSettings?: boolean;
  }>(),
  { mushafFontLocked: false, tourReplay: false, playerSettings: false },
);

const emit = defineEmits<{
  close: [];
  "replay-tour": [];
  "open-player-settings": [];
  /** Sent just before the view changes, while the old view is still laid out */
  "view-change": [];
}>();

const fontSettings = useFontSettingsStore();
const { quranFont, fontScale, fontCategory, fontVersion, isQcf } =
  storeToRefs(fontSettings);

const { appVersion, commitHash, builtAt } = useRuntimeConfig().public;
// Bangkok time in a fixed format, so server and client render the same text
const buildDate = new Date(Number(builtAt)).toLocaleString("sv-SE", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const buildInfo = [appVersion && `v${appVersion}`, commitHash, buildDate]
  .filter(Boolean)
  .join(" · ");

const readerSettings = useReaderSettingsStore();
const { selectedSourceId, translationSources, thaiTextScale, themePreference } =
  storeToRefs(readerSettings);

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "ตามระบบ" },
  { value: "light", label: "สว่าง" },
  { value: "dark", label: "มืด" },
];

const view = ref<"main" | "source">("main");
const transitionName = ref<"slide-forward" | "slide-back">("slide-forward");

const selectedSource = computed(() =>
  translationSources.value.find((s) => s.id === selectedSourceId.value),
);

function enterSourceView() {
  transitionName.value = "slide-forward";
  emit("view-change");
  view.value = "source";
}

function backToMain() {
  transitionName.value = "slide-back";
  emit("view-change");
  view.value = "main";
}

function pickSource(id: number) {
  readerSettings.setTranslationSource(id);
  feature("translation_change");
  backToMain();
}

const activeTab = ref<FontCategory>(fontCategory.value);

const tabs: { value: FontCategory; label: string }[] = [
  { value: "uthmani", label: "อุษมานีย์" },
  { value: "indopak", label: "มะญีด" },
  { value: "tajweed", label: "ตัจวีด" },
];

const fontOptions: {
  key: QuranFont;
  label: string;
  description: string;
  category: FontCategory;
}[] = [
  {
    key: QuranFont.MadaniV2,
    label: "King Fahd V2",
    description:
      "ศูนย์กษัตริย์ฟาฮัดเพื่อการพิมพ์อัลกุรอาน ฉบับปรับปรุงปีฮิจเราะห์ 1423",
    category: "uthmani",
  },
  {
    key: QuranFont.MadaniV1,
    label: "King Fahd V1",
    description:
      "ศูนย์กษัตริย์ฟาฮัดเพื่อการพิมพ์อัลกุรอาน ฉบับปีฮิจเราะห์ 1405",
    category: "uthmani",
  },
  {
    key: QuranFont.QPCHafs,
    label: "QPC Uthmani Hafs",
    description:
      "ตัวอักษรอุษมานีย์ทางการจากศูนย์กษัตริย์ฟาฮัด ตามรูปแบบมุศฮัฟมะดีนะฮ์",
    category: "uthmani",
  },
  {
    key: QuranFont.IndoPak,
    label: "IndoPak Nastaleeq",
    description: "กุรอานแบบอักษร IndoPak 15 บรรทัด",
    category: "indopak",
  },
  {
    key: QuranFont.TajweedV4,
    label: "Tajweed",
    description: "ตัวอักษรเน้นสีตามตัจวีด",
    category: "tajweed",
  },
];

const filteredOptions = computed(() =>
  fontOptions.filter((opt) => opt.category === activeTab.value),
);

function selectFont(font: QuranFont) {
  fontSettings.setFont(font);
  feature("font_change");
}

function selectTab(value: string | number) {
  const tab = tabs.find((t) => t.value === value);
  if (!tab) return;
  activeTab.value = tab.value;
  const firstOption = fontOptions.find((opt) => opt.category === tab.value);
  if (firstOption) selectFont(firstOption.key);
}

/** Al-Fatihah 1:2 word data, embedded for the preview */
const PREVIEW_WORDS = [
  {
    id: 1,
    position: 1,
    char_type_name: "word" as const,
    code_v1: "ﭖ",
    code_v2: "ﱆ",
    text_uthmani: "ٱلْحَمْدُ",
    text_qpc_hafs: "ٱلۡحَمۡدُ",
    text_indopak:
      "اَلۡحَمۡدُ",
    text: "ٱلْحَمْدُ",
    page_number: 1,
    line_number: 3,
  },
  {
    id: 2,
    position: 2,
    char_type_name: "word" as const,
    code_v1: "ﭗ",
    code_v2: "ﱇ",
    text_uthmani: "لِلَّهِ",
    text_qpc_hafs: "لِلَّهِ",
    text_indopak: "لِلّٰهِ",
    text: "لِلَّهِ",
    page_number: 1,
    line_number: 3,
  },
  {
    id: 3,
    position: 3,
    char_type_name: "word" as const,
    code_v1: "ﭘ",
    code_v2: "ﱈ",
    text_uthmani: "رَبِّ",
    text_qpc_hafs: "رَبِّ",
    text_indopak: "رَبِّ",
    text: "رَبِّ",
    page_number: 1,
    line_number: 3,
  },
  {
    id: 4,
    position: 4,
    char_type_name: "word" as const,
    code_v1: "ﭙ",
    code_v2: "ﱉ",
    text_uthmani:
      "ٱلْعَـٰلَمِينَ",
    text_qpc_hafs:
      "ٱلۡعَٰلَمِينَ",
    text_indopak:
      "الۡعٰلَمِيۡنَ٩‏",
    text: "ٱلْعَـٰلَمِينَ",
    page_number: 1,
    line_number: 3,
  },
] satisfies QuranWord[];

const previewWordsRef = computed(() => PREVIEW_WORDS);

const {
  isFontLoaded: isPreviewFontLoaded,
  isFontLoading: isPreviewFontLoading,
} = useQcfFont(previewWordsRef, fontVersion);

const isPreviewLoading = computed(() => {
  if (!isQcf.value) return false;
  return isPreviewFontLoading(1);
});

const previewScale = computed(() => 1 + (fontScale.value - 3) * 0.12);

const steppers = computed(() => [
  {
    key: "arabic",
    label: "ขนาดอักษรอาหรับ",
    value: fontScale.value,
    min: 1,
    max: 10,
    decAria: "ลดขนาดอักษรอาหรับ",
    incAria: "เพิ่มขนาดอักษรอาหรับ",
    dec: () => fontSettings.decreaseFontScale(),
    inc: () => fontSettings.increaseFontScale(),
  },
  {
    key: "thai",
    label: "ขนาดคำอธิบายภาษาไทย",
    value: thaiTextScale.value,
    min: 1,
    max: 5,
    decAria: "ลดขนาดคำอธิบายภาษาไทย",
    incAria: "เพิ่มขนาดคำอธิบายภาษาไทย",
    dec: () => readerSettings.setThaiTextScale(thaiTextScale.value - 1),
    inc: () => readerSettings.setThaiTextScale(thaiTextScale.value + 1),
  },
]);
</script>

<template>
  <!-- data-view sizes the modal (see ReaderSettingsModal), following the view chosen rather than the one still sliding out -->
  <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden font-sans text-fg" :data-view="view">
    <Transition :name="transitionName">
      <div v-if="view === 'main'" key="main" class="flex min-h-0 flex-1 flex-col bg-canvas">
        <header class="flex shrink-0 items-center justify-between border-b border-line py-2 pr-2 pl-5">
          <h2 class="text-[17px] font-bold">ตั้งค่าการอ่าน</h2>
          <UiIconButton aria-label="ปิด" @click="emit('close')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </UiIconButton>
        </header>

        <!-- A wide modal (desktop, landscape tablet) puts the font picker in its own column beside the rest -->
        <div class="scrollbar-dot scrollbar-ui @container min-h-0 flex-1 overflow-y-auto pb-6">
         <div class="@3xl:grid @3xl:grid-cols-2 @3xl:items-start @3xl:gap-x-2">
          <section class="flex flex-col gap-2.5 px-5 pt-5 @3xl:col-start-1">
            <h3 class="text-[13px] font-semibold text-fg-muted">โหมดสี</h3>
            <UiSegmented
              :options="themeOptions"
              :model-value="themePreference"
              aria-label="โหมดสี"
              kind="radio"
              @update:model-value="readerSettings.setThemePreference($event as ThemePreference)"
            >
              <template #icon="{ option }">
                <svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <template v-if="option.value === 'system'"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></template>
                  <template v-else-if="option.value === 'light'"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></template>
                  <path v-else d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
                </svg>
              </template>
            </UiSegmented>
            <p v-if="mushafFontLocked" class="text-xs leading-relaxed text-fg-muted">
              หน้ามุศฮัฟแสดงบนกระดาษสีสว่างเสมอ โหมดมืดใช้กับหน้าอื่นของแอป
            </p>
          </section>

          <section v-if="translationSources.length > 0" class="px-5 pt-5 @3xl:col-start-1">
            <h3 class="mb-1 text-[13px] font-semibold text-fg-muted">คำแปลเนื้อหา</h3>
            <button
              type="button"
              class="flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-left hover:bg-line/60 focus-visible:outline-2 focus-visible:outline-accent"
              @click="enterSourceView"
            >
              <!-- The full description is in the source list; here it only hints which source is chosen -->
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="text-[15px] font-semibold text-fg">{{ selectedSource?.name || "ค่าเริ่มต้นของระบบ" }}</span>
                <span v-if="selectedSource?.description" class="line-clamp-2 text-[13px] leading-relaxed text-fg-2"><ThaiText :text="selectedSource.description" /></span>
              </span>
              <svg class="shrink-0 text-fg-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </section>

          <section class="flex flex-col gap-2.5 px-5 pt-5 @3xl:col-start-2 @3xl:row-span-4 @3xl:row-start-1 @3xl:mt-5 @3xl:self-stretch @3xl:border-l @3xl:border-line/70 @3xl:pt-0">
            <h3 class="text-[13px] font-semibold text-fg-muted">รูปแบบตัวอักษร</h3>
            <div class="flex min-h-[132px] flex-col items-center justify-center gap-1 rounded-2xl bg-surface px-4 py-4 text-center">
              <div v-if="isQcf && isPreviewLoading" class="flex min-h-16 items-center justify-center" role="status" aria-label="กำลังโหลดตัวอย่าง">
                <svg class="size-6 animate-spin text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
              </div>
              <template v-else>
                <div
                  class="flex justify-center gap-[0.1em] text-[1.75rem] leading-[2.2] text-fg"
                  dir="rtl"
                  :style="{ fontSize: `${1.75 * previewScale}rem` }"
                >
                  <template v-for="word in PREVIEW_WORDS" :key="word.id">
                    <QuranGlyphWord
                      v-if="isQcf"
                      :glyph-code="getWordTextField(word, quranFont)"
                      :page-number="word.page_number"
                      :font-version="fontVersion"
                      :is-font-loaded="isPreviewFontLoaded(word.page_number)"
                    />
                    <QuranTextWord
                      v-else
                      :text="getWordTextField(word, quranFont)"
                      :quran-font="quranFont"
                    />
                  </template>
                </div>
                <span class="text-xs text-fg-muted">ตัวอย่าง · อัล-ฟาติฮะฮ์ 1:2</span>
              </template>
            </div>
            <UiSegmented
              :options="tabs"
              :model-value="activeTab"
              aria-label="รูปแบบตัวอักษร"
              kind="radio"
              @update:model-value="selectTab"
            />
            <div role="radiogroup" aria-label="ฟอนต์" class="flex flex-col gap-1.5">
              <button
                v-for="opt in filteredOptions"
                :key="opt.key"
                type="button"
                role="radio"
                :aria-checked="quranFont === opt.key"
                class="flex min-h-[52px] items-center gap-2.5 rounded-xl bg-canvas px-3.5 py-3 text-left focus-visible:outline-2 focus-visible:outline-accent"
                :class="quranFont === opt.key ? 'border-[1.5px] border-fg' : 'border border-line'"
                @click="selectFont(opt.key)"
              >
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="text-sm font-bold">{{ opt.label }}</span>
                  <span class="text-xs" :class="quranFont === opt.key ? 'text-fg-2' : 'text-fg-muted'">{{ opt.description }}</span>
                </span>
                <svg v-if="quranFont === opt.key && isPreviewLoading" class="size-[18px] shrink-0 animate-spin text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
                <svg v-else-if="quranFont === opt.key" class="shrink-0 text-accent" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
              </button>
            </div>
            <p v-if="mushafFontLocked" class="text-xs leading-relaxed text-fg-muted">
              หน้ามุศฮัฟใช้ฟอนต์ King Fahd V2 เสมอ เพื่อให้บรรทัดตรงตามต้นฉบับ ฟอนต์ที่เลือกจะแสดงในโหมดสองภาษาและหน้าอ่านรายอายะห์
            </p>
          </section>

          <section class="flex flex-col px-5 pt-5 @3xl:col-start-1">
            <h3 class="mb-1.5 text-[13px] font-semibold text-fg-muted">ขนาดตัวอักษร</h3>
            <div
              v-for="row in steppers"
              :key="row.key"
              class="flex min-h-[52px] items-center border-b border-hairline last:border-b-0"
            >
              <span class="flex-1 text-[15px]">{{ row.label }}</span>
              <button
                type="button"
                :aria-label="row.decAria"
                :disabled="row.value <= row.min"
                class="flex size-11 items-center justify-center rounded-[10px] text-lg disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-accent"
                @click="row.dec"
              >
                −
              </button>
              <span class="w-8 text-center font-bold tabular-nums" aria-live="polite">{{ row.value }}</span>
              <button
                type="button"
                :aria-label="row.incAria"
                :disabled="row.value >= row.max"
                class="flex size-11 items-center justify-center rounded-[10px] text-lg disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-accent"
                @click="row.inc"
              >
                +
              </button>
            </div>
          </section>

          <section v-if="playerSettings" class="flex flex-col px-5 pt-5 @3xl:col-start-1">
            <h3 class="mb-1 text-[13px] font-semibold text-fg-muted">เสียงอ่าน</h3>
            <button
              type="button"
              class="flex min-h-[52px] items-center border-b border-hairline text-left focus-visible:outline-2 focus-visible:outline-accent"
              @click="emit('open-player-settings')"
            >
              <span class="flex-1 text-[15px]">ผู้อ่านและการเล่นเสียง</span>
              <svg class="shrink-0 text-fg-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </section>
         </div>

          <button
            v-if="tourReplay"
            type="button"
            class="mx-auto mt-5 flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-accent hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-accent"
            @click="emit('replay-tour')"
          >
            ดูวิธีใช้งานอีกครั้ง
          </button>

        </div>

        <footer class="shrink-0 px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-center">
          <p class="text-xs text-fg-muted">บันทึกอัตโนมัติในเครื่องนี้</p>
          <p class="mt-0.5 select-text font-mono text-[11px] text-fg-subtle" dir="ltr">{{ buildInfo }}</p>
        </footer>
      </div>

      <div v-else key="source" class="flex min-h-0 flex-1 flex-col bg-canvas">
        <header class="flex shrink-0 items-center border-b border-line py-2 pr-2 pl-1">
          <UiIconButton aria-label="กลับ" @click="backToMain">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </UiIconButton>
          <h2 class="flex-1 text-[17px] font-bold">แหล่งที่มาของคำแปล</h2>
          <UiIconButton aria-label="ปิด" @click="emit('close')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </UiIconButton>
        </header>
        <div role="radiogroup" aria-label="แหล่งที่มาของคำแปล" class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-6">
          <button
            v-for="source in translationSources"
            :key="source.id"
            type="button"
            role="radio"
            :aria-checked="selectedSourceId === source.id"
            class="flex min-h-[56px] w-full items-start gap-3 border-b border-hairline py-3 text-left focus-visible:outline-2 focus-visible:outline-accent"
            @click="pickSource(source.id)"
          >
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="text-[15px]" :class="{ 'font-semibold': selectedSourceId === source.id }">{{ source.name }}</span>
              <span v-if="source.description" class="text-xs leading-relaxed text-fg-muted">{{ source.description }}</span>
            </span>
            <svg v-if="selectedSourceId === source.id" class="mt-0.5 shrink-0 text-accent" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.slide-forward-enter-active,
.slide-forward-leave-active,
.slide-back-enter-active,
.slide-back-leave-active {
  transition:
    transform 0.28s cubic-bezier(0.32, 0.72, 0.2, 1),
    opacity 0.2s ease;
}
.slide-forward-leave-active,
.slide-back-leave-active {
  position: absolute;
  inset: 0;
}
/* The source list is the top sheet: it slides in over the settings, and away to uncover them */
.slide-forward-enter-active {
  position: relative;
}
.slide-forward-enter-active,
.slide-back-leave-active {
  z-index: 1;
}
.slide-forward-enter-from {
  transform: translateX(100%);
  opacity: 0;
}
.slide-forward-leave-to {
  transform: translateX(-20%);
  opacity: 0;
}
.slide-back-enter-from {
  transform: translateX(-20%);
  opacity: 0;
}
.slide-back-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
/* The wide modal resizes between views, so the views cross-fade inside it rather than slide */
@media (min-width: 1024px) {
  .slide-forward-enter-active,
  .slide-back-enter-active {
    transition: opacity 0.22s ease 0.06s;
  }
  .slide-forward-leave-active,
  .slide-back-leave-active {
    transition: opacity 0.12s ease;
  }
  .slide-forward-enter-from,
  .slide-forward-leave-to,
  .slide-back-enter-from,
  .slide-back-leave-to {
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .slide-forward-enter-active,
  .slide-forward-leave-active,
  .slide-back-enter-active,
  .slide-back-leave-active {
    transition: none;
  }
}
</style>
