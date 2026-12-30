<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";
import type { AyahTopic } from "~/composables/useAyahTopics";
import { WIDE_QUERY } from "~/utils/panelWidth";

interface MushafPage {
  page: number;
  verseFrom: number;
  verseTo: number;
}

const props = defineProps<{
  surahs: Surah[];
  surahId: number;
  pages: MushafPage[];
  currentPage: number;
  /** This surah's topic headings; empty when the topics service has none or is unreachable */
  topics?: AyahTopic[];
  /** The reader's place in this surah, highlighted in its topics */
  currentAyah?: number | null;
  /** Where to land when opened from the rail */
  section?: "surahs" | "pages" | "bookmarks";
  /** Changes on every request to open, including repeats of the same section */
  request?: number;
  /** Wide screens: the reader folded the always-open column away */
  columnHidden?: boolean;
}>();

/**
 * One panel for every width, placed by CSS: a drawer on phones and tablets, an overlay beside the icon rail on
 * medium desktops, and a column from 1440px, where `columnHidden` shows and hides it instead of `open`.
 */
const open = defineModel<boolean>("open", { default: false });

const root = ref<HTMLElement | null>(null);
const scroller = ref<HTMLElement | null>(null);
const flyout = ref<HTMLElement | null>(null);
useFocusTrap(root, open);
useScrollLock(open);

type Tab = "surah" | "juz";
const tabs: { value: Tab; label: string }[] = [
  { value: "surah", label: "ซูเราะห์" },
  { value: "juz", label: "ญุซ" },
];
const tab = ref<Tab>("surah");
async function selectTab(value: string | number) {
  tab.value = value === "juz" ? "juz" : "surah";
  hideTopics(false);
  await nextTick();
  reveal(tab.value === "juz" ? targets.juz : targets.surahs, false);
}

const flyoutId = useId();
/** The surah whose topics fly out beside the panel */
const topicsSurah = ref<number | null>(null);
// Keeps the last surah on screen while the flyout slides away after topicsSurah is cleared
const shownSurah = ref<number>(0);
watch(topicsSurah, (surah) => {
  if (surah) shownSurah.value = surah;
});
const topicsName = computed(() => props.surahs.find((s) => s.id === shownSurah.value)?.name_thai ?? "");

async function showTopics(surah: number) {
  if (topicsSurah.value === surah) return hideTopics(true);
  topicsSurah.value = surah;
  await nextTick();
  flyout.value?.focus({ preventScroll: true });
}

function hideTopics(refocus: boolean) {
  const surah = topicsSurah.value;
  topicsSurah.value = null;
  if (refocus && surah) root.value?.querySelector<HTMLElement>(`[data-topics-for="${surah}"]`)?.focus({ preventScroll: true });
}

function close() {
  topicsSurah.value = null;
  open.value = false;
}

// Scrolls the panel itself; scrollIntoView would also move the page under it
function reveal(selector: string, focus: boolean) {
  const box = scroller.value;
  const target = box?.querySelector<HTMLElement>(selector);
  if (!box || !target) return;
  const offset = (el: Element) => el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  // A jump into the surah list starts at its heading at the earliest, so early surahs don't leave bookmarks on view
  const list = selector === targets.bookmarks ? null : box.querySelector("#contents-surahs");
  const head = box.querySelector<HTMLElement>("[data-panel-head]")?.offsetHeight ?? 0;
  box.scrollTop = Math.max(list ? offset(list) - head - 8 : 0, offset(target) - Math.max(box.clientHeight / 3, head + 8));
  if (focus) target.focus({ preventScroll: true });
}

const targets = {
  surahs: "[data-current-surah]",
  juz: "#contents-juz [aria-current]",
  bookmarks: "#contents-bookmarks a",
} as const;

watch([open, () => props.section, () => props.request], async ([on]) => {
  if (!on) {
    topicsSurah.value = null;
    return;
  }
  tab.value = "surah";
  // After useFocusTrap has focused the panel
  await nextTick();
  await nextTick();
  const section = props.section ?? "surahs";
  // "In this surah" opens the panel with the surah being read already flown out
  if (section === "pages") {
    reveal(targets.surahs, false);
    topicsSurah.value = null;
    void showTopics(props.surahId);
    return;
  }
  reveal(targets[section], true);
});

// Without a scrim (the always-open column), a click anywhere outside closes the flyout
function onPointerDown(e: PointerEvent) {
  if (topicsSurah.value && !root.value?.contains(e.target as Node)) hideTopics(false);
}
watch(topicsSurah, (surah) => {
  if (!import.meta.client) return;
  if (surah) document.addEventListener("pointerdown", onPointerDown);
  else document.removeEventListener("pointerdown", onPointerDown);
});

// A column folded on an earlier visit starts folded, without sliding away on load
const settled = ref(false);

let wideQuery: MediaQueryList | null = null;
function onWideChange(e: MediaQueryListEvent) {
  if (e.matches) open.value = false;
}

onMounted(() => {
  wideQuery = window.matchMedia(WIDE_QUERY);
  wideQuery.addEventListener("change", onWideChange);
  if (wideQuery.matches) reveal(targets.surahs, false);
  requestAnimationFrame(() => requestAnimationFrame(() => { settled.value = true; }));
});

onBeforeUnmount(() => {
  wideQuery?.removeEventListener("change", onWideChange);
  document.removeEventListener("pointerdown", onPointerDown);
});

// Escape steps back one layer: the flyout first, then the panel
function onKeydown(e: KeyboardEvent) {
  if (e.key !== "Escape") return;
  if (topicsSurah.value) {
    e.preventDefault();
    hideTopics(true);
  } else if (open.value) {
    e.preventDefault();
    close();
  }
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-[55] bg-night/30 desk:top-16 desk:left-16 desk:bg-night/10 wide:hidden dark:bg-night/50 dark:desk:bg-night/25"
    aria-hidden="true"
    @click="close"
  />
  <div
    ref="root"
    :role="open ? 'dialog' : 'navigation'"
    :aria-modal="open || undefined"
    aria-label="สารบัญ"
    class="fixed top-0 bottom-0 left-0 z-[60] flex w-[calc(300px+env(safe-area-inset-left))] max-w-[86vw] flex-col pl-[env(safe-area-inset-left)] bg-canvas duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] desk:top-16 desk:left-16 desk:w-[280px] wide:sticky wide:top-16 wide:left-auto wide:h-[calc(100dvh-4rem)] wide:w-[264px] wide:shrink-0 wide:translate-x-0 wide:self-start wide:border-r wide:border-hairline wide:shadow-none motion-reduce:transition-none"
    :class="[
      open ? 'visible translate-x-0 transition-[translate] shadow-[8px_0_24px_rgba(17,20,24,0.08)] [clip-path:inset(-48px_-400px_-48px_0)] dark:shadow-[8px_0_24px_rgba(0,0,0,0.3)]' : 'invisible -translate-x-full transition-[translate,visibility] desk:-translate-x-[calc(100%+4rem)]',
      columnHidden ? 'wide:invisible wide:-ml-[264px]' : 'wide:visible wide:ml-0',
      settled ? 'motion-safe:wide:transition-[margin,visibility]' : 'wide:transition-none',
      topicsSurah ? 'wide:z-20' : 'wide:z-auto rounded-r-[20px] wide:rounded-none',
    ]"
    @keydown="onKeydown"
  >
    <!-- With the flyout open the scrollbar would run in the seam, so it keeps its gutter but goes clear -->
    <div ref="scroller" :class="topicsSurah ? '![--scrollbar-dot:transparent] ![--scrollbar-line:transparent]' : 'rounded-r-[20px] wide:rounded-none'" class="scrollbar-dot scrollbar-ui relative z-10 flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto bg-canvas px-4 pt-3 pb-6 desk:pt-5">
      <div data-panel-head class="sticky -top-3 z-10 -mx-4 -mt-3 flex flex-col gap-2 bg-canvas px-4 pt-3 pb-1 desk:-top-5 desk:-mt-5 desk:pt-5">
        <div class="flex items-center gap-2 wide:hidden">
          <span class="flex-1 text-[15px] font-bold text-fg">สารบัญ</span>
          <UiIconButton aria-label="ปิดสารบัญ" class="-mr-2" @click="close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </UiIconButton>
        </div>
        <NuxtLink
          to="/"
          class="flex min-h-11 items-center gap-2.5 rounded-[10px] bg-surface-2 px-2.5 text-sm font-semibold text-fg transition-colors hover:bg-line focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          @click="close"
        >
          <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-6h4v6" /></svg>
          กลับหน้าหลัก
        </NuxtLink>
        <UiSegmented :options="tabs" :model-value="tab" aria-label="เลือกตาม" id-prefix="contents" @update:model-value="selectTab" />
      </div>

      <div v-if="tab === 'juz'" id="contents-panel-juz" role="tabpanel" aria-labelledby="contents-tab-juz">
        <ReadingContentsJuzList id="contents-juz" :surahs="surahs" :current-page="currentPage" @navigate="close" />
      </div>
      <div v-else id="contents-panel-surah" role="tabpanel" aria-labelledby="contents-tab-surah" class="flex flex-col gap-3.5">
        <section id="contents-bookmarks" aria-labelledby="contents-bookmarks-title">
          <h2 id="contents-bookmarks-title" class="px-2.5 pb-1.5 text-xs font-bold text-fg-muted">ที่คั่น</h2>
          <ReadingContentsBookmarks :surahs="surahs" @navigate="close" />
        </section>

        <div class="h-px shrink-0 bg-hairline" />

        <section aria-labelledby="contents-surahs">
          <h2 id="contents-surahs" class="px-2.5 pb-1.5 text-xs font-bold text-fg-muted">ซูเราะห์</h2>
          <ReadingContentsSurahList
            :surahs="surahs"
            :current-id="surahId"
            :topics-id="topicsSurah"
            :flyout-id="flyoutId"
            @navigate="close"
            @topics="showTopics"
          />
        </section>

        <div class="h-px shrink-0 bg-hairline" />

        <NuxtLink
          to="/topics"
          class="flex min-h-11 items-center rounded-[10px] px-2.5 text-sm font-medium text-fg-2 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          @click="close"
        >
          หัวข้อเนื้อหาทั้งหมด →
        </NuxtLink>
      </div>
    </div>

    <!-- One surface with the panel: joined by a hairline, shadow only on its outer edge -->
    <Transition
      enter-active-class="transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      leave-active-class="transition-[translate,opacity] duration-200 ease-in motion-reduce:transition-none"
      enter-from-class="-translate-x-full opacity-0"
      leave-to-class="-translate-x-full opacity-0"
    >
      <section
        v-if="topicsSurah"
        :id="flyoutId"
        ref="flyout"
        tabindex="-1"
        :aria-label="`หัวข้อใน${topicsName}`"
        class="absolute inset-y-0 left-full flex w-[300px] flex-col max-md:left-0 max-md:z-20 max-md:w-full overflow-hidden rounded-r-[20px] bg-canvas shadow-[inset_24px_0_28px_-24px_rgba(17,20,24,0.12),8px_0_24px_rgba(17,20,24,0.08)] outline-none dark:shadow-[inset_24px_0_28px_-24px_rgba(0,0,0,0.45),8px_0_24px_rgba(0,0,0,0.3)]"
      >
        <header class="flex shrink-0 items-center gap-2.5 px-4 pt-3 pb-2 desk:pt-5">
          <UiSurahBadge :number="shownSurah" :size="34" />
          <h2 class="min-w-0 flex-1 truncate text-[15px] font-bold text-fg">{{ topicsName }}</h2>
          <UiIconButton aria-label="ปิดหัวข้อ" class="-mr-2" @click="hideTopics(true)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </UiIconButton>
        </header>
        <TopicsSurahTopicList
          :key="shownSurah"
          class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto px-4 pb-4"
          :surah="shownSurah"
          :topics="shownSurah === surahId ? topics : undefined"
          :current-ayah="shownSurah === surahId ? currentAyah : undefined"
          @navigate="close"
        />
      </section>
    </Transition>
  </div>
</template>
