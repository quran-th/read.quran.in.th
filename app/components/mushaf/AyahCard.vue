<script setup lang="ts">
/**
 * One ayah's translation and tools, opened by tapping a word on a Mushaf page that has no translation column beside it.
 * ‹ › step ayah by ayah across surahs; the page turns along so the highlighted ayah stays on screen.
 */
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch } from "vue";
import type { Verse } from "~/stores/quranStore";
import { useQuranStore } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { usePageTranslations } from "~/composables/usePageTranslations";
import { useAyahActions } from "~/composables/useAyahActions";

const props = defineProps<{
  open: boolean;
  verseKey: string | null;
  /** The Mushaf page the ayah sits on */
  page: number;
  studyEnabled?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  step: [direction: "prev" | "next"];
  study: [verseKey: string];
  pageTranslation: [verseKey: string];
}>();

const quranStore = useQuranStore();
const readerSettings = useReaderSettingsStore();

const at = computed(() => {
  const [surah, verse] = (props.verseKey ?? "").split(":").map(Number);
  return surah && verse ? { surah, verse } : null;
});
const surahName = computed(() => quranStore.surahs.find((s) => s.id === at.value?.surah)?.name_thai);
const lastVerseOfQuran = computed(() => quranStore.surahs.find((s) => s.id === 114)?.verses_count ?? 6);
const canPrev = computed(() => !!at.value && (at.value.surah > 1 || at.value.verse > 1));
const canNext = computed(() => !!at.value && (at.value.surah < 114 || at.value.verse < lastVerseOfQuran.value));

const { verses, loading } = usePageTranslations(toRef(props, "page"), toRef(props, "open"));
const verse = computed(() => verses.value.find((v) => `${v.surahNumber}:${v.verseNumber}` === props.verseKey));
const shownVerses = computed(() => (verse.value ? [verse.value] : []));

const source = computed(() => readerSettings.translationSources.find((s) => s.id === readerSettings.selectedSourceId));
const isMukhtasar = computed(() => !!source.value && source.value.id === readerSettings.mukhtasarSourceId);

const {
  isReciting,
  isPlaying,
  togglePlay,
  bookmark,
  bookmarkHexColor,
  showBookmarkEditor,
  hasOpenedBookmark,
  saveBookmark,
  openBookmark,
  removeBookmark,
  showShareSheet,
  hasOpenedShare,
  handleShare,
  preloadShare,
} = useAyahActions({
  verses: () => [verse.value ?? { verseNumber: at.value?.verse ?? 1, content: "", translation: "" }],
  surahNumber: () => at.value?.surah ?? 1,
  surahName: () => surahName.value,
  sourceId: () => readerSettings.selectedSourceId,
  sourceName: () => source.value?.name,
  words: () => undefined,
  pageNumber: () => props.page,
  enableRecitation: () => true,
});

const openReport = inject<(verse: Verse, categories?: string[]) => void>("openReport", () => {});

const moreOpen = ref(false);
const moreRoot = ref<HTMLElement | null>(null);

function report() {
  moreOpen.value = false;
  if (verse.value) openReport({ ...verse.value, surahNumber: at.value?.surah });
}

function readWholePage() {
  moreOpen.value = false;
  if (props.verseKey) emit("pageTranslation", props.verseKey);
}

watch(() => [props.open, props.verseKey], () => {
  moreOpen.value = false;
});

const panel = ref<HTMLElement | null>(null);
const body = ref<HTMLElement | null>(null);
watch(() => props.verseKey, () => body.value?.scrollTo({ top: 0 }));

// The card lists the notes under the translation, so a marker jumps to its note instead of opening the popover
function jumpToFootnote(e: MouseEvent) {
  const marker = (e.target as HTMLElement).closest<HTMLElement>("button[aria-haspopup]");
  if (!marker || !body.value?.contains(marker)) return;
  e.stopPropagation();
  body.value.querySelector(`[data-footnote="${marker.textContent?.trim()}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
const open = toRef(props, "open");
useScrollLock(open);
// The share sheet is a native modal <dialog>, which the trap can't tell apart from the page behind the card
useFocusTrap(panel, computed(() => props.open && !showShareSheet.value));

function handleKeydown(e: KeyboardEvent) {
  if (!props.open || e.key !== "Escape" || e.defaultPrevented) return;
  // A sheet opened from the card (bookmark, share, report) closes first
  if (showBookmarkEditor.value || showShareSheet.value) return;
  const inner = document.activeElement?.closest('[aria-modal="true"]');
  if (inner && inner !== panel.value) return;
  e.preventDefault();
  if (moreOpen.value) moreOpen.value = false;
  else emit("close");
}

// The phone page is fitted to the screen and doesn't scroll, so while the card is open the page slides up
// (MushafReader reads this shift) just enough that the open ayah sits above the card
const pageShift = useState("ayah-card-page-shift", () => 0);
const SHIFT_GAP = 12;
let shiftFrame = 0;
let shiftTries = 0;
let shiftObserver: ResizeObserver | null = null;

function placeAyah() {
  cancelAnimationFrame(shiftFrame);
  shiftFrame = requestAnimationFrame(() => {
    const page = document.querySelector<HTMLElement>(".mushaf-page-wrapper > .mushaf-page");
    const wrapper = page?.parentElement;
    const viewport = wrapper?.parentElement;
    if (!props.open || !props.verseKey || !page || !wrapper || !viewport || !panel.value) {
      pageShift.value = 0;
      return;
    }
    const words = page.querySelectorAll<HTMLElement>(`.quran-word[data-verse-key="${props.verseKey}"]`);
    // After ‹ › crosses a page the new page renders a few frames later; keep the current shift until it does
    if (!words.length) {
      if (shiftTries++ < 60) placeAyah();
      return;
    }
    shiftTries = 0;
    let top = Infinity;
    let bottom = -Infinity;
    for (const word of words) {
      const rect = word.getBoundingClientRect();
      top = Math.min(top, rect.top);
      bottom = Math.max(bottom, rect.bottom);
    }
    // Measured from the page's own top, which moves with it, so a shift still easing in cancels out
    const pageTop = page.getBoundingClientRect().top;
    const restingTop = wrapper.getBoundingClientRect().top + page.offsetTop;
    const ayahTop = restingTop + top - pageTop;
    const ayahBottom = restingTop + bottom - pageTop;
    const needed = ayahBottom - (panel.value.getBoundingClientRect().top - SHIFT_GAP);
    // An ayah taller than the space left keeps its start under the header
    const room = Math.max(0, ayahTop - viewport.getBoundingClientRect().top - SHIFT_GAP);
    pageShift.value = needed <= 0 ? 0 : Math.round(Math.min(needed, room));
  });
}

watch(
  () => [props.open, props.verseKey, props.page, panel.value] as const,
  ([isOpen, , , el]) => {
    shiftObserver?.disconnect();
    shiftTries = 0;
    if (!isOpen || !el) {
      cancelAnimationFrame(shiftFrame);
      pageShift.value = 0;
      return;
    }
    shiftObserver ??= new ResizeObserver(placeAyah);
    shiftObserver.observe(el);
    const page = document.querySelector(".mushaf-page-wrapper > .mushaf-page");
    if (page) shiftObserver.observe(page);
    nextTick(placeAyah);
  },
  { flush: "post" },
);

function handlePointerDown(e: PointerEvent) {
  if (moreOpen.value && !moreRoot.value?.contains(e.target as Node)) moreOpen.value = false;
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  document.addEventListener("pointerdown", handlePointerDown);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
  document.removeEventListener("pointerdown", handlePointerDown);
  shiftObserver?.disconnect();
  cancelAnimationFrame(shiftFrame);
  pageShift.value = 0;
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="open && verseKey" class="fixed inset-0 z-50 font-sans">
        <div class="absolute inset-0" aria-hidden="true" @click="emit('close')" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-label="`อายะห์ ${verseKey}${surahName ? ` ซูเราะห์${surahName}` : ''}`"
          class="absolute inset-x-0 bottom-0 mx-auto flex max-h-[60dvh] max-w-2xl flex-col rounded-t-[20px] bg-paper-pill pb-[env(safe-area-inset-bottom)] text-ink shadow-[0_-8px_24px_rgba(60,45,25,0.12)]"
        >
          <div class="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-[#cdc6b8]" aria-hidden="true" />
          <div class="flex shrink-0 items-center gap-1 px-2 pt-1">
            <button
              type="button"
              aria-label="อายะห์ก่อนหน้า"
              :disabled="!canPrev"
              class="flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:active:scale-100 disabled:active:bg-transparent"
              @click="emit('step', 'prev')"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6" /></svg>
            </button>
            <button
              type="button"
              aria-label="อายะห์ถัดไป"
              :disabled="!canNext"
              class="flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:active:scale-100 disabled:active:bg-transparent"
              @click="emit('step', 'next')"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <span class="flex-1" />
            <button
              type="button"
              aria-label="ปิด"
              class="flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
              @click="emit('close')"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
            </button>
          </div>

          <div class="flex shrink-0 items-center gap-2.5 px-5 pt-1">
            <UiAyahPill :ayah-key="verseKey" tint class="shrink-0" />
            <h2 class="min-w-0 text-base font-semibold text-ink">{{ surahName }}</h2>
          </div>

          <div ref="body" class="scrollbar-dot min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-1" @click.capture="jumpToFootnote" @pointerenter.capture.stop @focus.capture.stop>
            <template v-if="verse">
              <MushafPageTranslationVerses :verses="shownVerses" size="sheet" :page="page" />
              <ol v-if="verse.footnotes?.length" class="mb-2 space-y-1 font-reading text-xs leading-relaxed text-ink-muted">
                <li v-for="fn in verse.footnotes" :key="fn.number" :data-footnote="fn.number">
                  <span class="font-semibold tabular-nums">{{ fn.number }}.</span> <ThaiText :text="fn.text" />
                </li>
              </ol>
              <p class="text-xs text-ink-muted">
                <template v-if="isMukhtasar">— ตัฟซีร อัล-มุคตะศ็อร (อธิบายความหมายสรุป)</template>
                <template v-else-if="source">— {{ source.name }}</template>
              </p>
            </template>
            <p v-else class="py-6 text-center text-sm text-ink-muted">{{ loading ? "กำลังโหลดคำแปล…" : "ยังไม่มีคำแปลของอายะห์นี้" }}</p>
          </div>

          <div class="relative flex shrink-0 justify-around px-2 pt-2 pb-3">
            <button
              type="button"
              :aria-label="isPlaying ? 'หยุดเสียงอ่านชั่วคราว' : 'ฟังเสียงอ่านจากอายะห์นี้'"
              class="flex min-w-14 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
              :class="isReciting ? 'text-sage-600' : 'text-ink-icon'"
              @click="togglePlay"
            >
              <svg v-if="isPlaying" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
              <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              <span class="text-[10.5px] leading-none font-medium" aria-hidden="true">{{ isPlaying ? "หยุด" : "ฟัง" }}</span>
            </button>
            <button
              v-if="studyEnabled"
              type="button"
              aria-label="ศึกษาอายะห์นี้"
              class="flex min-w-14 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
              @click="emit('study', verseKey)"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z" /></svg>
              <span class="text-[10.5px] leading-none font-medium" aria-hidden="true">ศึกษา</span>
            </button>
            <button
              type="button"
              :aria-label="bookmark ? 'ปรับที่คั่น' : 'คั่นอายะห์นี้'"
              aria-haspopup="dialog"
              :aria-expanded="showBookmarkEditor"
              class="flex min-w-14 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
              @click="openBookmark"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                :fill="bookmarkHexColor ?? 'none'"
                stroke="currentColor"
                :style="bookmarkHexColor && { color: `color-mix(in oklab, ${bookmarkHexColor} 70%, var(--color-ink))` }"
                stroke-width="1.8"
                stroke-linejoin="round"
                aria-hidden="true"
              ><path d="M6 3h12v18l-6-4-6 4z" /></svg>
              <span class="text-[10.5px] leading-none font-medium" aria-hidden="true">คั่น</span>
            </button>
            <button
              type="button"
              aria-label="แชร์"
              class="flex min-w-14 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
              @pointerdown="preloadShare"
              @click="handleShare"
            >
              <UiShareIcon class="text-[20px]" />
              <span class="text-[10.5px] leading-none font-medium" aria-hidden="true">แชร์</span>
            </button>
            <div ref="moreRoot" class="relative">
              <button
                type="button"
                aria-label="เพิ่มเติม"
                aria-haspopup="menu"
                :aria-expanded="moreOpen"
                class="flex min-w-14 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-ink-icon transition-[background-color,transform] duration-100 hover:bg-paper-tint active:scale-[0.94] active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
                @click="moreOpen = !moreOpen"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></svg>
                <span class="text-[10.5px] leading-none font-medium" aria-hidden="true">เพิ่มเติม</span>
              </button>
              <div
                v-if="moreOpen"
                role="menu"
                class="absolute right-0 bottom-full z-10 mb-1 w-[220px] rounded-2xl bg-paper-pill p-1.5 shadow-menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  class="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm text-ink transition-colors duration-100 hover:bg-paper-tint active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500"
                  @click="readWholePage"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16M4 10h16M4 15h16M4 20h10" /></svg>
                  คำแปลทั้งหน้า
                </button>
                <button
                  type="button"
                  role="menuitem"
                  :disabled="!verse"
                  class="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm text-ink transition-colors duration-100 hover:bg-paper-tint active:bg-paper-wash focus-visible:outline-2 focus-visible:outline-sage-500 disabled:cursor-default disabled:opacity-40 disabled:active:bg-transparent"
                  @click="report"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4" /><path d="M4 4h13l-2 4 2 4H4" /></svg>
                  แจ้งข้อผิดพลาด
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <LazyReadingAyahBookmarkSheet
    v-if="hasOpenedBookmark && at"
    :visible="showBookmarkEditor"
    :bookmark="bookmark"
    :surah-name="surahName"
    :surah-number="at.surah"
    :ayah="at.verse"
    @update:visible="showBookmarkEditor = $event"
    @save="saveBookmark"
    @remove="removeBookmark"
  />
  <LazyReadingShareAyahSheet
    v-if="hasOpenedShare && at"
    :visible="showShareSheet"
    :surah-number="at.surah"
    :surah-name="surahName"
    :ayah="at.verse"
    :source-id="readerSettings.selectedSourceId"
    @update:visible="showShareSheet = $event"
  />
</template>
