<script setup lang="ts">
import { storeToRefs } from "pinia";
import type { QuranWord } from "~/types/quran";
import { useFontSettingsStore } from "~/stores/fontSettingsStore";
import { useQuranStore } from "~/stores/quranStore";
import { useQcfFont } from "~/composables/useQcfFont";
import { stripFootnoteMarkers } from "~/utils/shareCard";
import { SHARE_PRESETS, meshCss } from "~/utils/sharePresets";

interface Featured { ref: string; ayahs: { n: number; text: string }[] }

/** `hero`: the wide card above the surah list on desktop; otherwise the compact card in the side column */
const props = defineProps<{ hero?: boolean }>();
const headingId = useId();

const quran = useQuranStore();
const { fontVersion, isQcf } = storeToRefs(useFontSettingsStore());

const entry = shallowRef<Featured | null>(null);
const words = shallowRef<QuranWord[]>([]);
const failed = ref(false);
// Each featured ayah wears the share-card mood that matches what it says
const AYAH_MOOD: Record<string, string> = {
  "17:23-24": "blossom", // tenderness toward parents
  "57:20": "desert", // worldly life withering like harvest
  "99:6-8": "hereafter", // deeds weighed on the Day
  "2:186": "night", // "I am near" to the one who calls
  "107:1-7": "lonely", // rebuke for neglecting the orphan and the prayer
  "5:8": "mist", // even-handed justice, even toward those you dislike
  "5:32": "dawn", // saving one life saves all
  "36:78-79": "garden", // life given back to dry bones
  "3:190-191": "dusk", // the heavens, the earth, night and day
  "13:28": "sage", // hearts at rest in remembrance
  "112:1-4": "nur", // the oneness of Allah
  "20:132": "dawn", // a family kept to its prayer, its provision left to Allah
};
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
  // Glyphs overshoot their line by a pixel or two; only a hidden line counts as clipped
  clipped.value = el.scrollHeight - el.clientHeight > 8;
});

// A different reviewed ayah on each visit, never the one shown last time. The phone and desktop cards
// both mount on the home page, so the pick is shared and made once
const LAST_KEY = "home:ayah:last";
const pickState = useState<number | null>("home-ayah-pick", () => null);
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
    if (pickState.value === null) pickState.value = pickIndex(list.length);
    const pick = list[pickState.value]!;
    entry.value = pick;
    preset.value = SHARE_PRESETS.find((p) => p.id === AYAH_MOOD[pick.ref]) ?? preset.value;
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
  <section :aria-labelledby="headingId" :class="props.hero ? 'pb-6' : 'px-5 pt-6 lg:px-0'">
    <div
      v-if="!failed"
      class="relative isolate flex flex-col items-center overflow-hidden rounded-[20px] text-center shadow-[0_10px_30px_-20px_rgba(17,20,24,0.25)]"
      :class="props.hero ? 'px-10 pt-6 pb-4' : 'px-5 pt-4 pb-3'"
      :style="{ background: meshCss(preset.background), color: preset.text }"
    >
      <div v-if="preset.background.scrim" class="absolute inset-0 -z-10 bg-black" :style="{ opacity: preset.background.scrim }" aria-hidden="true" />
      <h2 :id="headingId" class="flex items-center gap-1.5 text-[12px] font-medium tracking-wide opacity-80">
        <UiLogo :size="13" />
        อายะห์ประจำวัน
      </h2>

      <template v-if="entry && ready">
        <div
          ref="arabicEl"
          dir="rtl"
          lang="ar"
          class="mt-2 flex flex-wrap justify-center overflow-hidden pt-2"
          :class="[
            props.hero ? 'max-h-[11.7rem] max-w-[46rem] text-[1.85rem] leading-[2.8rem] [--mushaf-line-height:2.8rem]' : 'max-h-[11.3rem] text-[1.45rem] leading-[2.4rem] [--mushaf-line-height:2.4rem]',
            clipped && '[mask-image:linear-gradient(to_bottom,#000_calc(100%_-_1.6rem),transparent)]',
          ]"
        >
          <QuranWord
            v-for="w in words"
            :key="`${w.verse_key}-${w.position}`"
            :word="w"
            :is-font-loaded="isFontLoaded(w.page_number)"
          />
        </div>
        <p class="mt-4 font-reading leading-[1.7] opacity-95" :class="props.hero ? 'line-clamp-5 max-w-[60ch] text-[16px]' : 'self-stretch lg:line-clamp-8 text-left text-[15px]'">
          <template v-for="a in thai" :key="a.n">
            <span v-if="thai.length > 1" class="mr-1 text-xs tabular-nums opacity-70">({{ a.n }})</span><ThaiText :text="a.text" />{{ " " }}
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
        <div class="mt-4 w-full rounded-xl bg-white/10" :class="props.hero ? 'h-[8.4rem]' : 'h-[9.6rem]'" />
        <div class="mt-4 w-full rounded-xl bg-white/10" :class="props.hero ? 'h-[6.8rem]' : 'h-[8rem]'" />
        <div class="h-[5.5rem]" />
      </div>
    </div>
  </section>
</template>
