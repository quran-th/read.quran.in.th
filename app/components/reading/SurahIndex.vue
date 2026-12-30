<script setup lang="ts">
/**
 * SurahIndex — the Mushaf page's table of contents: set straight on the surround
 * beside the spread's sheet, or inside MushafSurahIndexOverlay on other layouts. The open surah is highlighted and scrolled into view.
 * A few of the latest bookmarks and reads sit above the list, outside its scroll, so they show without scrolling up.
 * The คลังของฉัน tab holds the whole library, so the reader's bar needs no button of its own for it.
 */
import { computed, nextTick, onMounted, ref, watch } from "vue";
import type { BookmarkRow } from "~/composables/useLibraryRows";
import { storeToRefs } from "pinia";
import { useQuranStore } from "~/stores/quranStore";
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";
import { useLibraryStore } from "~/stores/libraryStore";
import { feature } from "~/composables/useTrack";

const props = defineProps<{ currentSurah?: number; currentPage?: number }>();
const emit = defineEmits<{ select: [surah: number]; navigate: [] }>();

const quranStore = useQuranStore();
const { surahs } = storeToRefs(quranStore);

const QUICK_LIMIT = 2;
const library = useLibraryStore();
const route = useRoute();
const { bookmarkRow, recentRow } = useLibraryRows();
const recentBookmarks = computed(() => (library.ready ? library.bookmarks.slice(0, QUICK_LIMIT).map(bookmarkRow) : []));
// The page being read is always the newest read, so it is left out
const recentReads = computed(() => (library.ready
  ? library.recent.filter((r) => r.path !== route.path).slice(0, QUICK_LIMIT).map(recentRow)
  : []));
const list = ref<HTMLElement | null>(null);

type Tab = "surahs" | "juz" | "library";
const tabs: { value: Tab; label: string }[] = [
  { value: "surahs", label: "ซูเราะห์" },
  { value: "juz", label: "ญุซ" },
  { value: "library", label: "คลัง" },
];
const tab = ref<Tab>("surahs");

async function selectTab(value: string | number) {
  tab.value = value === "library" || value === "juz" ? value : "surahs";
  if (tab.value === "library") {
    feature("library");
    return;
  }
  await nextTick();
  if (tab.value === "juz") document.querySelector("#index-panel-juz [aria-current]")?.scrollIntoView({ block: "center" });
  else revealCurrent("instant");
}

function revealCurrent(behavior: ScrollBehavior) {
  const item = list.value?.querySelector<HTMLElement>('[aria-current="page"]');
  item?.scrollIntoView({ block: "center", behavior });
}

onMounted(async () => {
  if (surahs.value.length === 0) await quranStore.fetchSurahs();
  await nextTick();
  revealCurrent("instant");
});

watch(() => props.currentSurah, async () => {
  await nextTick();
  revealCurrent("smooth");
});
</script>

<template>
  <nav aria-label="สารบัญซูเราะห์" class="flex h-full flex-col text-ink">
    <NuxtLink
      to="/"
      class="mx-1 mt-1 flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] bg-surface-2 px-2.5 text-sm font-semibold text-fg transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
    >
      <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-6h4v6" /></svg>
      กลับหน้าหลัก
    </NuxtLink>
    <UiSegmented class="mx-1 mt-2 mb-1 shrink-0" size="md" :options="tabs" :model-value="tab" aria-label="สารบัญหรือคลังของฉัน" id-prefix="index" @update:model-value="selectTab" />
    <LibraryContent v-if="tab === 'library'" id="index-panel-library" role="tabpanel" aria-labelledby="index-tab-library" class="-mx-3 mt-1" @navigate="emit('navigate')" />
    <div v-if="tab === 'juz'" id="index-panel-juz" role="tabpanel" aria-labelledby="index-tab-juz" class="scrollbar-dot mt-1 min-h-0 flex-1 overflow-y-auto pr-1">
      <ReadingContentsJuzList :surahs="surahs" :current-page="currentPage" mushaf @navigate="emit('navigate')" />
    </div>
    <div v-show="tab === 'surahs'" id="index-panel-surahs" role="tabpanel" aria-labelledby="index-tab-surahs" class="flex min-h-0 flex-1 flex-col">
      <div v-if="recentBookmarks.length || recentReads.length" class="shrink-0 pb-2">
        <section v-for="group in [{ label: 'ที่คั่นหน้าล่าสุด', rows: recentBookmarks }, { label: 'อ่านล่าสุด', rows: recentReads }]" v-show="group.rows.length" :key="group.label" :aria-label="group.label">
          <h3 class="px-2.5 pt-1.5 pb-0.5 text-[11px] font-semibold text-ink-muted">{{ group.label }}</h3>
          <ul class="m-0 list-none p-0">
            <li v-for="row in group.rows" :key="row.key">
              <NuxtLink
                :to="row.to"
                class="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 outline-none transition-colors hover:bg-paper-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sage-500"
                @click="emit('navigate')"
              >
                <span class="flex w-6 shrink-0 justify-center">
                  <span v-if="'hex' in row" class="flex size-5 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: (row as BookmarkRow).hex }" aria-hidden="true">
                    <ReadingBookmarkIcon :name="(row as BookmarkRow).icon ?? 'heart'" solid class="size-2.5" />
                  </span>
                  <svg v-else class="size-4 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm leading-5 text-ink-soft">{{ row.title }}</span>
                  <span class="block truncate text-[11px] leading-4 text-ink-muted">{{ row.detail }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>
        <h3 class="px-2.5 pt-2.5 pb-0.5 text-[11px] font-semibold text-ink-muted">ซูเราะห์</h3>
      </div>
      <ol ref="list" class="scrollbar-dot m-0 min-h-0 flex-1 list-none overflow-y-auto p-0 pr-1 [mask-image:linear-gradient(to_bottom,transparent,#000_12px,#000_calc(100%-24px),transparent)]">
        <li v-for="surah in surahs" :key="surah.id">
          <button
            type="button"
            :aria-current="surah.id === currentSurah ? 'page' : undefined"
            class="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sage-500"
            :class="surah.id === currentSurah ? 'bg-sage-wash' : 'hover:bg-paper-tint'"
            @click="emit('select', surah.id)"
          >
            <span class="w-6 shrink-0 text-xs font-semibold tabular-nums text-sage-600">{{ surah.id }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm leading-5" :class="surah.id === currentSurah ? 'font-semibold text-ink' : 'text-ink-soft'">{{ surah.name_thai }}</span>
              <span class="block truncate text-[11px] leading-4 text-ink-muted">{{ surah.name_meaning_thai }}</span>
            </span>
            <span v-if="surah.id === currentSurah" class="sr-only">กำลังอ่าน</span>
            <span class="sr-only" lang="ar">{{ surah.name_arabic }}</span>
            <span aria-hidden="true" dir="rtl" class="shrink-0 font-[SurahNameV4] text-[22px] leading-none text-ink-soft">{{ getSurahNameGlyph(surah.id) }}</span>
          </button>
        </li>
      </ol>
    </div>
  </nav>
</template>
