<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { QuranWord } from "~/types/quran";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useQuranStore } from "~/stores/quranStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { stripFootnoteMarkers } from "~/utils/shareCard";
import { SHARE_PRESETS, meshCss } from "~/utils/sharePresets";

interface Featured { ref: string; ayahs: { n: number; text: string }[] }

const quran = useQuranStore();
const { fontVersion, isQcf } = storeToRefs(useFontSettingsStore());

const entry = shallowRef<Featured | null>(null);
const words = shallowRef<QuranWord[]>([]);
const failed = ref(false);
// Calm share-card backgrounds with light text; the fire and despair moods don't suit a welcome card
const CARD_PRESETS = ["dawn", "sage", "rivers", "rain", "lagoon", "dusk", "garden", "night"];
const preset = shallowRef(SHARE_PRESETS.find((p) => p.id === "dawn")!);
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
    const id = CARD_PRESETS[Math.floor(Math.random() * CARD_PRESETS.length)];
    preset.value = SHARE_PRESETS.find((p) => p.id === id) ?? preset.value;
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
    <div
      v-if="!failed"
      class="relative isolate flex flex-col items-center overflow-hidden rounded-[20px] px-5 pt-4 pb-3 text-center shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]"
      :style="{ background: meshCss(preset.background), color: preset.text }"
    >
      <div v-if="preset.background.scrim" class="absolute inset-0 -z-10 bg-black" :style="{ opacity: preset.background.scrim }" aria-hidden="true" />
      <h2 id="home-ayah" class="flex items-center gap-1.5 text-[12px] font-medium tracking-wide opacity-80">
        <UiLogo :size="13" />
        อายะห์คัดสรร
      </h2>

      <template v-if="entry && ready">
        <div
          ref="arabicEl"
          dir="rtl"
          lang="ar"
          class="mt-4 flex max-h-[10.8rem] flex-wrap justify-center overflow-hidden text-[1.45rem] leading-[2.4rem] [--mushaf-line-height:2.4rem]"
          :class="clipped && '[mask-image:linear-gradient(to_bottom,#000_calc(100%_-_1.6rem),transparent)]'"
        >
          <QuranWord
            v-for="w in words"
            :key="`${w.verse_key}-${w.position}`"
            :word="w"
            :is-font-loaded="isFontLoaded(w.page_number)"
          />
        </div>
        <p class="mt-4 line-clamp-8 font-reading text-[15px] leading-[1.7] opacity-95">
          <template v-for="a in thai" :key="a.n">
            <span v-if="thai.length > 1" class="mr-1 text-xs tabular-nums opacity-70">({{ a.n }})</span>{{ a.text }}{{ " " }}
          </template>
        </p>
        <p class="mt-3 text-[13px] opacity-80">{{ surahName }}</p>
        <p class="text-[11px] tabular-nums opacity-60">{{ refLabel }}</p>
        <NuxtLink
          :to="`/${surahNumber}/${firstAyah}`"
          class="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current"
        >
          อ่านต่อ
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </NuxtLink>
      </template>
      <div v-else class="flex w-full flex-col items-center" aria-hidden="true">
        <div class="mt-4 h-[9.6rem] w-full rounded-xl bg-white/10" />
        <div class="mt-4 h-[8rem] w-full rounded-xl bg-white/10" />
        <div class="h-[5.5rem]" />
      </div>
    </div>
  </section>
</template>
