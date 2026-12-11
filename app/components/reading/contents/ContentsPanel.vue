<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";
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
  /** Where to land when opened from the rail */
  section?: "surahs" | "pages" | "bookmarks";
}>();

/**
 * One panel for every width, placed by CSS: a ☰ drawer on tablets, an overlay beside the icon rail on
 * medium desktops, and an always-open column from 1440px, where `open` plays no part.
 */
const open = defineModel<boolean>("open", { default: false });

const root = ref<HTMLElement | null>(null);
useFocusTrap(root, open);
useScrollLock(open);

function close() {
  open.value = false;
}

function pagePath(p: MushafPage) {
  return p.verseFrom === 1 ? `/${props.surahId}` : `/${props.surahId}/${p.verseFrom}`;
}

// Scrolls the panel itself; scrollIntoView would also move the page under it
function reveal(selector: string, focus: boolean) {
  const scroller = root.value;
  const target = scroller?.querySelector<HTMLElement>(selector);
  if (!scroller || !target) return;
  const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  scroller.scrollTop = Math.max(0, top - scroller.clientHeight / 3);
  if (focus) target.focus({ preventScroll: true });
}

const targets = {
  surahs: "[data-current-surah]",
  pages: "[data-current-page]",
  bookmarks: "#contents-bookmarks a",
} as const;

watch(open, async (on) => {
  if (!on) return;
  // After useFocusTrap has focused the first control
  await nextTick();
  await nextTick();
  reveal(targets[props.section ?? "surahs"], true);
});

let wideQuery: MediaQueryList | null = null;
function onWideChange(e: MediaQueryListEvent) {
  if (e.matches) open.value = false;
}

onMounted(() => {
  wideQuery = window.matchMedia(WIDE_QUERY);
  wideQuery.addEventListener("change", onWideChange);
  if (wideQuery.matches) reveal(targets.surahs, false);
});

onBeforeUnmount(() => wideQuery?.removeEventListener("change", onWideChange));

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && open.value) {
    e.preventDefault();
    close();
  }
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-[55] hidden bg-night/30 md:block desk:bg-night/10 wide:hidden dark:bg-night/50 dark:desk:bg-night/25"
    aria-hidden="true"
    @click="close"
  />
  <div
    ref="root"
    :role="open ? 'dialog' : 'navigation'"
    :aria-modal="open || undefined"
    aria-label="สารบัญ"
    class="scrollbar-dot scrollbar-ui fixed top-0 bottom-0 left-0 z-[60] hidden w-[300px] flex-col gap-3.5 overflow-y-auto bg-canvas px-4 pt-3 pb-6 duration-200 md:flex desk:top-16 desk:left-16 desk:w-[280px] desk:pt-5 wide:visible wide:sticky wide:top-16 wide:left-auto wide:z-auto wide:h-[calc(100dvh-4rem)] wide:w-[264px] wide:shrink-0 wide:translate-x-0 wide:self-start wide:border-r wide:border-hairline wide:shadow-none motion-reduce:transition-none"
    :class="open ? 'visible translate-x-0 transition-[translate] shadow-[12px_0_32px_rgba(17,20,24,0.14)]' : 'invisible -translate-x-full transition-[translate,visibility] desk:-translate-x-[calc(100%+4rem)]'"
    @keydown="onKeydown"
  >
    <div class="flex items-center gap-2 wide:hidden">
      <span class="flex-1 text-[15px] font-bold text-fg">สารบัญ</span>
      <UiIconButton aria-label="ปิดสารบัญ" class="-mr-2" @click="close">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </UiIconButton>
    </div>

    <section aria-labelledby="contents-surahs">
      <h2 id="contents-surahs" class="px-2.5 pb-1.5 text-xs font-bold text-fg-muted">ซูเราะห์</h2>
      <ReadingContentsSurahList :surahs="surahs" :current-id="surahId" @navigate="close" />
    </section>

    <div class="h-px shrink-0 bg-hairline" />

    <section aria-labelledby="contents-pages">
      <h2 id="contents-pages" class="px-2.5 pb-1.5 text-xs font-bold text-fg-muted">ในซูเราะห์นี้</h2>
      <ol class="flex flex-col gap-0.5 text-[13px]">
        <li v-for="p in pages" :key="p.page">
          <NuxtLink
            :to="pagePath(p)"
            :aria-current="p.page === currentPage ? 'location' : undefined"
            :data-current-page="p.page === currentPage || undefined"
            class="flex min-h-11 items-center gap-2 rounded-[10px] px-2.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            :class="p.page === currentPage ? 'bg-surface font-semibold text-fg' : 'text-fg-2'"
            @click="close"
          >
            <span class="w-[60px] shrink-0 tabular-nums" :class="p.page !== currentPage && 'text-fg-muted'">หน้า {{ p.page }}</span>
            <span class="tabular-nums">อายะห์ {{ p.verseFrom === p.verseTo ? p.verseFrom : `${p.verseFrom}–${p.verseTo}` }}</span>
          </NuxtLink>
        </li>
      </ol>
    </section>

    <div class="h-px shrink-0 bg-hairline" />

    <section id="contents-bookmarks" aria-labelledby="contents-bookmarks-title">
      <h2 id="contents-bookmarks-title" class="px-2.5 pb-1.5 text-xs font-bold text-fg-muted">ที่คั่น</h2>
      <ReadingContentsBookmarks :surahs="surahs" @navigate="close" />
    </section>

    <div class="h-px shrink-0 bg-hairline" />

    <NuxtLink
      to="/topics"
      class="flex min-h-11 items-center gap-2 rounded-[10px] px-2.5 text-sm text-fg-2 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      @click="close"
    >
      <span class="flex-1">หัวข้อเนื้อหา</span>
      <span class="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-fg-muted">เร็ว ๆ นี้</span>
    </NuxtLink>
  </div>
</template>
