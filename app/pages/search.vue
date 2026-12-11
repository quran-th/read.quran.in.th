<script setup lang="ts">
import type { Verse } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { SEARCH_OVERLAY_INPUT_ID } from "~/composables/useSearchOverlay";

definePageMeta({ bottomNav: true });
useSeoMeta({ title: "ค้นหา - อัลกุรอานแปลไทย", robots: "noindex" });

const route = useRoute();
const router = useRouter();
const readerSettings = useReaderSettingsStore();
const surahs = await useSurahs();

const query = ref(typeof route.query.q === "string" ? route.query.q : "");
const field = ref<{ input: HTMLInputElement | null } | null>(null);
const recognizeOpen = ref(false);
// Mounted on first mic tap so the recorder code stays out of the /search chunk
const recognizeMounted = ref(false);
function openRecognize() {
  recognizeMounted.value = true;
  recognizeOpen.value = true;
}
const recognizeEnabled = useRuntimeConfig().public.verseFinder !== false;
const { remember: rememberTerm } = useRecentSearches();
const overlay = useSearchOverlay();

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

function remember(term = trimmed.value) {
  rememberTerm(term);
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

onMounted(() => {
  const input = field.value?.input;
  if (!input) return;
  if (overlay.handingOff.value) {
    // Arrived from the search overlay: take its latest text, caret and focus so typing carries on
    const from = document.getElementById(SEARCH_OVERLAY_INPUT_ID);
    const caret = from instanceof HTMLInputElement ? from.selectionStart : null;
    query.value = overlay.draft.value;
    input.value = query.value;
    input.focus({ preventScroll: true });
    if (caret !== null) input.setSelectionRange(caret, caret);
    overlay.close();
    overlay.handingOff.value = false;
    return;
  }
  if (window.matchMedia("(min-width: 768px)").matches) input.focus();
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
      <SearchField ref="field" v-model="query" input-id="q" @recognize="openRecognize" />
    </form>

    <div class="flex flex-col gap-[18px] px-5 pb-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12 lg:px-8">
      <SearchStart v-if="!trimmed" @pick="query = $event" />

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

    </div>
    <LazyRecognizeSheet v-if="recognizeEnabled && recognizeMounted" v-model:open="recognizeOpen" />
  </div>
</template>
