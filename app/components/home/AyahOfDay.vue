<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { QuranWord } from "~/types/quran";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useQuranStore } from "~/stores/quranStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { stripFootnoteMarkers } from "~/utils/shareCard";

interface Featured { ref: string; ayahs: { n: number; text: string }[] }

const quran = useQuranStore();
const { fontVersion, isQcf } = storeToRefs(useFontSettingsStore());

const entry = shallowRef<Featured | null>(null);
const words = shallowRef<QuranWord[]>([]);
const failed = ref(false);
const { isFontLoaded } = useQcfFont(words, fontVersion);

const surahNumber = computed(() => Number(entry.value?.ref.split(":")[0]));
const surahName = computed(() => quran.surahs.find((s) => s.id === surahNumber.value)?.name_thai ?? `ซูเราะห์ที่ ${surahNumber.value}`);
const firstAyah = computed(() => entry.value?.ayahs[0]?.n ?? 1);
const refLabel = computed(() => entry.value?.ref.replace("-", "–") ?? "");
const thai = computed(() => entry.value?.ayahs.map((a) => ({ n: a.n, text: stripFootnoteMarkers(a.text) })) ?? []);
const ready = computed(() => words.value.length > 0 && (!isQcf.value || words.value.every((w) => isFontLoaded(w.page_number))));

const arabicEl = ref<HTMLElement | null>(null);
const clipped = ref(false);
watch(arabicEl, async (el) => {
  if (!el) return;
  await nextTick();
  clipped.value = el.scrollHeight > el.clientHeight + 1;
});

// A different reviewed ayah on each visit, never the one shown last time
const LAST_KEY = "home:ayah:last";
function pickIndex(count: number) {
  const last = Number(localStorage.getItem(LAST_KEY) ?? -1);
  let i = Math.floor(Math.random() * count);
  if (count > 1 && i === last) i = (i + 1 + Math.floor(Math.random() * (count - 1))) % count;
  localStorage.setItem(LAST_KEY, String(i));
  return i;
}

onMounted(async () => {
  try {
    const list = (await import("~/data/featured-ayahs.json")).default as Featured[];
    const pick = list[pickIndex(list.length)]!;
    entry.value = pick;
    // Bundled snapshot (scripts/snapshot-featured-words.mjs): no per-visit download of a whole surah's words
    const bundled = (await import("~/data/featured-ayah-words.json")).default as Record<string, QuranWord[]>;
    const picked = bundled[pick.ref];
    if (!picked?.length) throw new Error(`No bundled words for ${pick.ref}`);
    words.value = picked;
  }
  catch (e) {
    failed.value = true;
    console.error("Ayah of the day: failed to load", e);
  }
});
</script>

<template>
  <section aria-labelledby="home-ayah" class="px-5 pt-6 lg:px-0">
    <div v-if="!failed" class="flex flex-col rounded-[20px] bg-surface p-[18px]">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="home-ayah" class="text-[13px] font-normal text-fg-muted">อายะห์คัดสรร</h2>
        <span v-if="entry" class="truncate text-[13px] tabular-nums text-fg-muted">{{ surahName }} {{ refLabel }}</span>
      </div>

      <template v-if="entry && ready">
        <div
          ref="arabicEl"
          dir="rtl"
          lang="ar"
          class="mt-3 flex max-h-[10.8rem] flex-wrap overflow-hidden text-[1.45rem] leading-[2.4rem] text-fg [--mushaf-line-height:2.4rem]"
          :class="[!isQcf && '[&_[data-end]]:text-accent', clipped && '[mask-image:linear-gradient(to_bottom,#000_calc(100%_-_1.6rem),transparent)]']"
        >
          <QuranWord
            v-for="w in words"
            :key="`${w.verse_key}-${w.position}`"
            :word="w"
            :is-font-loaded="isFontLoaded(w.page_number)"
          />
        </div>
        <p class="mt-3 line-clamp-8 font-reading text-[15px] leading-[1.7] text-fg-2">
          <template v-for="a in thai" :key="a.n">
            <span v-if="thai.length > 1" class="mr-1 text-xs tabular-nums text-fg-muted">({{ a.n }})</span>{{ a.text }}{{ " " }}
          </template>
        </p>
        <NuxtLink
          :to="`/${surahNumber}/${firstAyah}`"
          class="-mb-2 mt-1 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent"
        >
          อ่านต่อ
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </NuxtLink>
      </template>
      <div v-else class="flex flex-col" aria-hidden="true">
        <div class="mt-3 h-[9.6rem] rounded-xl bg-surface-2" />
        <div class="mt-3 h-[8rem] rounded-xl bg-surface-2" />
        <div class="h-[2.25rem]" />
      </div>
    </div>
  </section>
</template>
