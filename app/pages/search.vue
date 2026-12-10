<script setup lang="ts">
import type { Verse } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";

definePageMeta({ bottomNav: true });
useSeoMeta({ title: "ค้นหา - อัลกุรอานแปลไทย", robots: "noindex" });

const RECENT_KEY = "search:recent:v1";
const RECENT_MAX = 8;

const route = useRoute();
const router = useRouter();
const readerSettings = useReaderSettingsStore();
const surahs = await useSurahs();

const query = ref(typeof route.query.q === "string" ? route.query.q : "");
const input = ref<HTMLInputElement | null>(null);
const recognizeOpen = ref(false);
// Mounted on first mic tap so the recorder code stays out of the /search chunk
const recognizeMounted = ref(false);
function openRecognize() {
  recognizeMounted.value = true;
  recognizeOpen.value = true;
}
const recognizeEnabled = useRuntimeConfig().public.verseFinder !== false;
const recentSearches = ref<string[]>([]);

const trimmed = computed(() => query.value.trim());
const location = computed(() => parseLocation(trimmed.value));
const { filteredSurahs } = useSurahSearch(surahs, query);
const surahMatches = computed(() => (trimmed.value ? filteredSurahs.value.slice(0, 12) : []));

const surahName = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? "";

const jump = computed(() => {
  const loc = location.value;
  if (!loc) return null;
  if ("page" in loc) return { title: `หน้า ${loc.page}`, sub: "หน้ามุศฮัฟ", path: locationPath(loc) };
  if ("juz" in loc) return { title: `ญุซ ${loc.juz}`, sub: "เริ่มอ่านจากต้นญุซ", path: locationPath(loc) };
  const title = loc.ayah ? `${surahName(loc.surah)} ${loc.surah}:${loc.ayah}` : surahName(loc.surah);
  return { title, sub: loc.ayah ? "อายะห์" : "ซูเราะห์", path: locationPath(loc) };
});

const ayahKey = computed(() => {
  const loc = location.value;
  return loc && "surah" in loc && loc.ayah ? `${loc.surah}:${loc.ayah}` : null;
});
const preview = ref<{ key: string; arabic: string; translation: string } | null>(null);
let previewTimer: ReturnType<typeof setTimeout> | undefined;

async function fetchVerse(key: string): Promise<Verse | undefined> {
  try {
    const response = await fetch("/api/verses/by-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: [key], sourceId: readerSettings.selectedSourceId }),
    });
    const result: { success: boolean; data: { verses: Verse[] } } = await response.json();
    return result.success ? result.data.verses[0] : undefined;
  } catch {
    return undefined;
  }
}

watch(ayahKey, (key) => {
  clearTimeout(previewTimer);
  preview.value = null;
  if (!key || !import.meta.client) return;
  previewTimer = setTimeout(async () => {
    const verse = await fetchVerse(key);
    if (verse && ayahKey.value === key) {
      // Footnote markers like (*1*) mean nothing without the footnote text
      const translation = verse.translation.replace(/\s*\(\*\d+\*\)/g, "").trim();
      preview.value = { key, arabic: verse.content, translation };
    }
  }, 250);
}, { immediate: true });

let syncTimer: ReturnType<typeof setTimeout> | undefined;
watch(query, (value) => {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const q = value.trim();
    router.replace({ query: q ? { q } : {} });
  }, 300);
});

function readRecent(): string[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  recentSearches.value = list;
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Private mode or a full quota: the list lasts for this visit
  }
}

function remember(term = trimmed.value) {
  if (!term) return;
  writeRecent([term, ...recentSearches.value.filter((t) => t !== term)].slice(0, RECENT_MAX));
}

function openResult(path: string) {
  remember();
  navigateTo(path);
}

function submit() {
  const target = jump.value?.path ?? (surahMatches.value[0] ? `/${surahMatches.value[0].id}` : null);
  if (target) openResult(target);
  else remember();
}

function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
}

function clear() {
  query.value = "";
  input.value?.focus();
}

onMounted(() => {
  recentSearches.value = readRecent();
  if (window.matchMedia("(min-width: 768px)").matches) input.value?.focus();
});
onBeforeUnmount(() => {
  clearTimeout(previewTimer);
  clearTimeout(syncTimer);
});
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col bg-canvas text-fg lg:max-w-5xl">
    <form role="search" class="flex items-center gap-2 px-3 pb-3 pt-4 md:px-5 md:pt-8" @submit.prevent="submit">
      <UiIconButton aria-label="กลับ" class="text-fg md:hidden" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      </UiIconButton>
      <label for="q" class="sr-only">ค้นหา</label>
      <div class="flex h-12 flex-1 items-center gap-2 rounded-[14px] border-2 border-fg bg-canvas px-3">
        <svg class="text-fg-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          id="q"
          ref="input"
          v-model="query"
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          placeholder="ชื่อซูเราะห์ 2:255 หน้า 50 ญุซ 30"
          class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted [&::-webkit-search-cancel-button]:hidden"
        >
        <button
          v-if="query"
          type="button"
          aria-label="ล้างคำค้น"
          class="-mr-1.5 flex size-11 items-center justify-center rounded-full text-fg-muted focus-visible:outline-2 focus-visible:outline-accent"
          @click="clear"
        >
          <span class="flex size-8 items-center justify-center rounded-full bg-surface-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </span>
        </button>
        <UiIconButton v-else-if="recognizeEnabled" aria-label="ค้นหาจากเสียง" class="-mr-2 text-fg-2" @click="openRecognize">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        </UiIconButton>
      </div>
    </form>

    <div class="flex flex-col gap-[18px] px-5 pb-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12 lg:px-8">
      <section v-if="!trimmed" aria-label="ไปที่ตำแหน่ง" class="flex flex-col gap-2 lg:col-span-2">
        <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">พิมพ์ตำแหน่งได้โดยตรง</h2>
        <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0 text-[13px] text-fg-2">
          <li class="rounded-lg bg-surface-2 px-2.5 py-[5px]">2:255 → อายะห์</li>
          <li class="rounded-lg bg-surface-2 px-2.5 py-[5px]">หน้า 50</li>
          <li class="rounded-lg bg-surface-2 px-2.5 py-[5px]">ญุซ 30</li>
          <li class="rounded-lg bg-surface-2 px-2.5 py-[5px]">บะเกาะ → ซูเราะห์</li>
        </ul>
      </section>

      <section v-if="jump" aria-label="ไปที่ตำแหน่ง" class="flex flex-col gap-2 lg:col-start-1">
        <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">ไปที่ตำแหน่ง</h2>
        <NuxtLink
          :to="jump.path"
          class="flex flex-col gap-2 rounded-[14px] border border-line p-3.5 focus-visible:outline-2 focus-visible:outline-accent"
          @click="remember()"
        >
          <span class="flex items-center justify-between">
            <span class="text-[13px] font-semibold text-accent">{{ jump.title }}</span>
            <span class="text-xs text-fg-muted">{{ jump.sub }}</span>
          </span>
          <template v-if="preview">
            <span dir="rtl" lang="ar" class="block text-right text-[24px] leading-[2.2] sm:text-[26px]" style="font-family: UthmanicHafs, serif">{{ preview.arabic }}</span>
            <span class="line-clamp-3 font-reading text-base leading-[1.7] text-fg-2">{{ preview.translation }}</span>
          </template>
        </NuxtLink>
      </section>

      <section
        v-if="surahMatches.length"
        aria-label="ซูเราะห์"
        class="flex flex-col gap-1"
        :class="jump ? 'lg:col-start-2 lg:row-span-3 lg:row-start-1' : 'lg:col-span-2'"
      >
        <h2 class="mb-1 text-xs font-semibold tracking-[0.02em] text-fg-muted">ซูเราะห์</h2>
        <ul class="m-0 list-none p-0" :class="!jump && 'md:grid md:grid-cols-2 md:gap-x-8'">
          <BrowseSurahRow v-for="s in surahMatches" :key="s.id" :surah="s" dense @navigate="remember()" />
        </ul>
      </section>

      <p v-if="trimmed && !jump && !surahMatches.length" class="py-6 lg:col-span-2 text-center text-sm text-fg-muted">
        ไม่พบซูเราะห์หรือตำแหน่งที่ตรงกับ “{{ trimmed }}”
      </p>

      <section v-if="trimmed" aria-label="ค้นหาในคำแปลและเชิงอรรถ" class="rounded-[14px] border border-dashed border-line p-3.5">
        <p class="text-sm leading-[1.6] text-fg-muted">ค้นหาในคำแปล หัวข้อเนื้อหา และเชิงอรรถ เร็ว ๆ นี้</p>
      </section>

      <section v-if="!trimmed && recentSearches.length" aria-label="ค้นหาล่าสุด" class="flex flex-col gap-1 lg:col-span-2">
        <div class="mb-1 flex items-center justify-between">
          <h2 class="text-xs font-semibold text-fg-muted">ค้นหาล่าสุด</h2>
          <button type="button" class="min-h-11 px-1 text-xs font-semibold text-fg-muted focus-visible:outline-2 focus-visible:outline-accent" @click="writeRecent([])">
            ล้างทั้งหมด
          </button>
        </div>
        <button
          v-for="term in recentSearches"
          :key="term"
          type="button"
          class="flex min-h-11 items-center gap-2.5 text-left text-[15px] text-fg-2 focus-visible:outline-2 focus-visible:outline-accent"
          @click="query = term"
        >
          <svg class="text-fg-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
          {{ term }}
        </button>
      </section>
    </div>
    <LazyRecognizeSheet v-if="recognizeEnabled && recognizeMounted" v-model:open="recognizeOpen" />
  </div>
</template>
