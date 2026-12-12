<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { Surah, Verse } from "~/stores/quranStore";
import type { QuranWord } from "~/types/quran";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useMushafStore } from "~/stores/mushafStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { fetchAyahWords } from "~/utils/ayahWords";
import { stripFootnoteMarkers } from "~/utils/shareCard";

/** mushaf: opened over the Mushaf reader, so an ayah result turns the reader to its page rather than leaving it */
const props = defineProps<{ query: string; surahs: Surah[]; mushaf?: boolean }>();
const emit = defineEmits<{ navigate: [] }>();

const readerSettings = useReaderSettingsStore();
const query = toRef(props, "query");
const surahs = toRef(props, "surahs");

const trimmed = computed(() => query.value.trim());
const location = computed(() => parseLocation(trimmed.value));
const { filteredSurahs } = useSurahSearch(surahs, query);
const surahMatches = computed(() => (trimmed.value ? filteredSurahs.value.slice(0, 12) : []));

const surahName = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? "";

const ayahKey = computed(() => {
  const loc = location.value;
  return loc && "surah" in loc && loc.ayah ? `${loc.surah}:${loc.ayah}` : null;
});

const mushafStore = useMushafStore();
const ayahPage = ref<{ key: string; page: number } | null>(null);
watch(ayahKey, async (key) => {
  ayahPage.value = null;
  if (!props.mushaf || !key || !import.meta.client) return;
  const page = await mushafStore.getVersePage(key).catch(() => null);
  if (page && ayahKey.value === key) ayahPage.value = { key, page };
}, { immediate: true });

const jump = computed(() => {
  const loc = location.value;
  if (!loc) return null;
  if (ayahPage.value && ayahPage.value.key === ayahKey.value) {
    const { key, page } = ayahPage.value;
    return { title: `${surahName(Number(key.split(":")[0]))} ${key}`, sub: "อายะห์", path: `/page/${page}?ayah=${key}` };
  }
  if ("page" in loc) return { title: `หน้า ${loc.page}`, sub: "หน้ามุศฮัฟ", path: locationPath(loc) };
  if ("juz" in loc) return { title: `ญุซ ${loc.juz}`, sub: "เริ่มอ่านจากต้นญุซ", path: locationPath(loc) };
  const title = loc.ayah ? `${surahName(loc.surah)} ${loc.surah}:${loc.ayah}` : surahName(loc.surah);
  return { title, sub: loc.ayah ? "อายะห์" : "ซูเราะห์", path: locationPath(loc) };
});

/** Where Enter goes: the jump target, else the best surah match */
const target = computed(() => jump.value?.path ?? (surahMatches.value[0] ? `/${surahMatches.value[0].id}` : null));

const preview = shallowRef<{ key: string; words: QuranWord[]; translation: string } | null>(null);
const previewFailed = ref(false);
let previewTimer: ReturnType<typeof setTimeout> | undefined;

const assetsBaseUrl = useRuntimeConfig().public.assetsBaseUrl as string;
const { fontVersion, isQcf } = storeToRefs(useFontSettingsStore());
const previewWords = computed(() => preview.value?.words ?? []);
const { isFontLoaded } = useQcfFont(previewWords, fontVersion);
const previewReady = computed(() =>
  !!preview.value && (!isQcf.value || preview.value.words.every((w) => isFontLoaded(w.page_number))),
);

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
  previewFailed.value = false;
  if (!key || !import.meta.client) return;
  previewTimer = setTimeout(async () => {
    const [surah, ayah] = key.split(":").map(Number) as [number, number];
    const [verse, words] = await Promise.all([
      fetchVerse(key),
      fetchAyahWords(assetsBaseUrl, surah, ayah).catch(() => [] as QuranWord[]),
    ]);
    if (ayahKey.value !== key) return;
    if (!verse || !words.length) {
      previewFailed.value = true;
      return;
    }
    preview.value = { key, words, translation: stripFootnoteMarkers(verse.translation) };
  }, 250);
}, { immediate: true });

const arabicEl = ref<HTMLElement | null>(null);
const arabicClipped = ref(false);
watch(arabicEl, async (el) => {
  arabicClipped.value = false;
  if (!el) return;
  await nextTick();
  // Glyphs overhang their line box by a few px, so only a box held at its max height counts as clipped
  arabicClipped.value = el.clientHeight >= parseFloat(getComputedStyle(el).maxHeight) - 1 && el.scrollHeight > el.clientHeight + 1;
});

onBeforeUnmount(() => clearTimeout(previewTimer));

defineExpose({ target });
</script>

<template>
  <section v-if="jump" aria-label="ไปที่ตำแหน่ง" class="flex flex-col gap-2">
    <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">ไปที่ตำแหน่ง</h2>
    <NuxtLink
      :to="jump.path"
      class="flex flex-col gap-2 rounded-[14px] border border-line p-3.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
      @click="emit('navigate')"
    >
      <span class="flex items-center justify-between">
        <span class="text-[13px] font-semibold text-accent">{{ jump.title }}</span>
        <span class="text-xs text-fg-muted">{{ jump.sub }}</span>
      </span>
      <template v-if="ayahKey && !previewFailed">
        <template v-if="previewReady && preview">
          <span
            ref="arabicEl"
            dir="rtl"
            lang="ar"
            class="mt-1 flex max-h-[9rem] flex-wrap overflow-hidden text-[1.2rem] leading-[2rem] [--mushaf-line-height:2rem]"
            :class="arabicClipped && '[mask-image:linear-gradient(to_bottom,#000_calc(100%_-_1.6rem),transparent)]'"
          >
            <QuranWord
              v-for="w in preview.words"
              :key="`${w.verse_key}-${w.position}`"
              :word="w"
              :is-font-loaded="isFontLoaded(w.page_number)"
            />
          </span>
          <span class="line-clamp-3 font-reading text-sm leading-[1.65] text-fg-2"><ThaiText :text="preview.translation" /></span>
        </template>
        <span v-else class="flex flex-col gap-2" aria-hidden="true">
          <span class="mt-1 block h-[6rem] rounded-xl bg-surface-2" />
          <span class="block h-[4.35rem] rounded-xl bg-surface-2" />
        </span>
      </template>
    </NuxtLink>
  </section>

  <section v-if="surahMatches.length" aria-label="ซูเราะห์" class="flex flex-col gap-2">
    <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">ซูเราะห์</h2>
    <ul class="m-0 list-none p-0">
      <BrowseSurahRow v-for="s in surahMatches" :key="s.id" :surah="s" dense @navigate="emit('navigate')" />
    </ul>
  </section>

  <p v-if="trimmed && !jump && !surahMatches.length" class="text-sm leading-[1.6] text-fg-muted">
    ไม่พบซูเราะห์หรือตำแหน่งที่ตรงกับ “{{ trimmed }}”
  </p>

  <section v-if="trimmed" aria-label="ค้นหาในคำแปลและเชิงอรรถ" class="rounded-[14px] border border-dashed border-line p-3.5">
    <p class="text-sm leading-[1.6] text-fg-muted">ค้นหาในคำแปล หัวข้อเนื้อหา และเชิงอรรถ เร็ว ๆ นี้</p>
  </section>
</template>
