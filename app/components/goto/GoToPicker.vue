<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";
import type { AyahTopic } from "~/composables/useAyahTopics";

const props = withDefaults(
  defineProps<{ currentSurahId?: number; currentPage?: number; mode?: "verse" | "mushaf"; topics?: AyahTopic[]; currentAyah?: number | null }>(),
  { currentSurahId: undefined, currentPage: undefined, mode: "verse", topics: undefined, currentAyah: undefined },
);
const emit = defineEmits<{ navigate: [path: string] }>();
/** The surah drilled into for its topics; the sheet owns it so its header can turn into a back button */
const topicsSurah = defineModel<number | null>("topicsSurah", { default: null });

const library = useLibraryStore();
const { surahs } = storeToRefs(useQuranStore());
// Fire-and-forget: the list fills the store, which the search and rows read from
if (surahs.value.length === 0) void useSurahs();

// Same key as the verse reader, so the mapping is fetched once and shared
interface PageSpan { page: number; verseFrom: number; verseTo: number }
const { data: pageMapping } = useLazyAsyncData<Record<string, PageSpan[]>>(
  "global-surah-page-mapping",
  () => $fetch(`${useRuntimeConfig().public.assetsBaseUrl}/quran-pages/surah-page-mapping.json`),
  { immediate: props.mode === "mushaf" },
);

/** Where a surah or ayah opens: the mushaf page holding it in mushaf mode, the verse reader otherwise */
function targetPath(surah: number, ayah?: number): string {
  const versePath = ayah && ayah > 1 ? `/${surah}/${ayah}` : `/${surah}`;
  if (props.mode !== "mushaf") return versePath;
  const spans = pageMapping.value?.[String(surah)];
  const at = ayah ?? 1;
  const span = spans?.find((p) => at >= p.verseFrom && at <= p.verseTo);
  return span ? `/page/${span.page}?ayah=${surah}:${at}` : versePath;
}
function pathFor(loc: NonNullable<ParsedLocation>): string {
  if ("page" in loc) return locationPath(loc);
  if ("juz" in loc) return juzTarget(loc.juz);
  return targetPath(loc.surah, loc.ayah);
}
// Juz N is drawn by the HeaderJuz font at U+E000 + N, the calligraphic title printed in the mushaf
const juzGlyph = (juz: number) => String.fromCodePoint(0xe000 + juz);
const currentJuz = computed(() => (props.currentPage ? juzOfPage(props.currentPage) : undefined));
function juzStartLabel(juz: number): string {
  const start = JUZ_STARTS[juz - 1];
  if (!start) return "";
  const name = surahs.value.find((s) => s.id === start.surah)?.name_thai ?? `ซูเราะห์ ${start.surah}`;
  return start.ayah > 1 ? `${name} ${start.ayah}` : name;
}
function juzTarget(juz: number): string {
  const start = JUZ_STARTS[juz - 1];
  return start ? targetPath(start.surah, start.ayah) : "/";
}

const query = ref("");
const { filteredSurahs } = useSurahSearch(surahs, query);
const parsed = computed(() => parseLocation(query.value));

const tab = ref<string | number>("surah");
// Mushaf page numbers only mean something on the Mushaf; the surah reader has no page context
const tabs = computed(() => [
  { value: "surah", label: "ซูเราะห์" },
  { value: "juz", label: "ญุซ" },
  ...(props.mode === "mushaf" ? [{ value: "page", label: "หน้า" }] : []),
]);

const surahInput = ref(props.currentSurahId ? String(props.currentSurahId) : "");
const ayahInput = ref("");
const formError = ref("");

const formSurah = computed(() => {
  const n = Number(toAsciiDigits(surahInput.value));
  return Number.isInteger(n) && n >= 1 && n <= 114 ? n : null;
});
const ayahRange = computed(() => {
  const count = formSurah.value ? versesInSurah(formSurah.value) : undefined;
  return count ? `1–${count}` : "";
});

function go(path: string) {
  emit("navigate", path);
  navigateTo(path);
}

function submitForm() {
  formError.value = "";
  if (!formSurah.value) {
    formError.value = "ใส่เลขซูเราะห์ 1–114";
    return;
  }
  if (ayahInput.value.trim() === "") return go(targetPath(formSurah.value));
  const loc = parseLocation(`${formSurah.value}:${toAsciiDigits(ayahInput.value)}`);
  if (!loc || !("surah" in loc)) {
    formError.value = `อายะห์ที่ถูกต้องคือ ${ayahRange.value}`;
    return;
  }
  go(pathFor(loc));
}

function submitSearch() {
  if (parsed.value) return go(pathFor(parsed.value));
  const first = filteredSurahs.value[0];
  if (first && query.value.trim()) go(targetPath(first.id));
}

const nameOf = (id?: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? "";

const shortcuts = computed(() => {
  const list: { key: string; label: string; path: string; query?: Record<string, string>; icon?: "clock" | "bookmark" }[] = [];
  const recent = library.recent[0];
  if (recent) {
    const label = recent.surah && recent.ayah
      ? `อ่านต่อ ${recent.surah}:${recent.ayah}`
      : recent.page ? `อ่านต่อ หน้า ${recent.page}` : "";
    if (label) list.push({ key: "recent", label, path: recent.path, query: recent.query, icon: "clock" });
  }
  const bookmark = library.bookmarks.find((b) => b.kind === "ayah" && b.surah && b.ayah);
  if (bookmark?.surah && bookmark.ayah) {
    list.push({
      key: "bookmark",
      label: `${nameOf(bookmark.surah)} ${bookmark.surah}:${bookmark.ayah}`.trim(),
      path: `/${bookmark.surah}/${bookmark.ayah}`,
      icon: "bookmark",
    });
  }
  list.push({ key: "kursi", label: "อายะตุลกุรสีย์ 2:255", path: targetPath(2, 255) });
  list.push({ key: "yasin", label: nameOf(36) || "ยาซีน", path: targetPath(36) });
  return list;
});
</script>

<template>
  <div class="relative flex h-full min-h-0 flex-col overflow-hidden bg-canvas text-fg">
    <div class="flex flex-col gap-3 border-b border-hairline px-4 pb-3 pt-1" :inert="topicsSurah !== null">
      <form role="search" class="flex h-12 items-center gap-2.5 rounded-[14px] bg-surface-2 px-3.5 text-fg-muted" @submit.prevent="submitSearch">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <label for="goto-q" class="sr-only">ค้นหาซูเราะห์</label>
        <input
          id="goto-q"
          v-model="query"
          type="search"
          enterkeyhint="go"
          autocomplete="off"
          placeholder="ชื่อซูเราะห์ หรือพิมพ์ 2:255"
          class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted"
        >
      </form>

      <form aria-label="ไปที่อายะห์" class="flex items-end gap-2" novalidate @submit.prevent="submitForm">
        <label class="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-muted">
          ซูเราะห์
          <input
            v-model="surahInput"
            inputmode="numeric"
            autocomplete="off"
            class="h-11 min-w-0 rounded-xl border border-line bg-canvas px-3 text-base text-fg focus-visible:outline-2 focus-visible:outline-accent"
          >
        </label>
        <label class="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-muted">
          อายะห์<template v-if="ayahRange"> ({{ ayahRange }})</template>
          <input
            v-model="ayahInput"
            inputmode="numeric"
            autocomplete="off"
            placeholder="เช่น 255"
            class="h-11 min-w-0 rounded-xl border border-line bg-canvas px-3 text-base text-fg focus-visible:outline-2 focus-visible:outline-accent"
          >
        </label>
        <button type="submit" class="h-11 rounded-xl bg-fg px-[18px] text-[15px] font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          ไป
        </button>
      </form>
      <p v-if="formError" role="alert" class="-mt-1 text-[13px] font-medium">{{ formError }}</p>

      <div class="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <NuxtLink
          v-for="chip in shortcuts"
          :key="chip.key"
          :to="chip.query ? { path: chip.path, query: chip.query } : chip.path"
          class="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-3 text-[13px] focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('navigate', chip.path)"
        >
          <svg v-if="chip.icon === 'clock'" class="text-accent" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
          <svg v-else-if="chip.icon === 'bookmark'" class="text-fg-2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
          {{ chip.label }}
        </NuxtLink>
      </div>

      <UiSegmented v-model="tab" :options="tabs" aria-label="เลือกตาม" size="lg" />
    </div>

    <div class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto" :inert="topicsSurah !== null">
      <template v-if="tab === 'surah'">
        <NuxtLink
          v-if="parsed"
          :to="pathFor(parsed)"
          class="mx-4 mt-3 flex min-h-12 items-center justify-between rounded-xl bg-surface px-4 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('navigate', pathFor(parsed))"
        >
          <span>
            ไปที่
            <template v-if="'page' in parsed">หน้า {{ parsed.page }}</template>
            <template v-else-if="'juz' in parsed">ญุซ {{ parsed.juz }}</template>
            <template v-else>{{ nameOf(parsed.surah) }} {{ parsed.ayah ? `${parsed.surah}:${parsed.ayah}` : '' }}</template>
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </NuxtLink>
        <ul class="m-0 list-none px-4">
          <BrowseSurahRow
            v-for="s in filteredSurahs"
            :key="s.id"
            :surah="s"
            :current="s.id === currentSurahId"
            :to="targetPath(s.id)"
            dense
            @navigate="emit('navigate', $event)"
          >
            <!-- Topics are a verse-reader feature, so the mushaf's picker leaves them out -->
            <button
              v-if="mode !== 'mushaf'"
              type="button"
              :data-topics-for="s.id"
              :aria-label="`หัวข้อใน${s.name_thai}`"
              class="flex size-12 shrink-0 items-center justify-center rounded-xl text-fg-muted active:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              @click="topicsSurah = s.id"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M4 12h7M4 17h9" /><path d="m16 9 3 3-3 3" /></svg>
            </button>
          </BrowseSurahRow>
        </ul>
        <p v-if="surahs.length > 0 && filteredSurahs.length === 0 && !parsed" class="px-4 py-10 text-center text-sm text-fg-muted">ไม่พบซูเราะห์ที่ตรงกับคำค้น</p>
      </template>

      <div v-else-if="tab === 'juz'" class="grid grid-cols-3 gap-2 p-4 sm:grid-cols-5">
        <NuxtLink
          v-for="n in JUZ_COUNT"
          :key="n"
          :to="juzTarget(n)"
          :aria-current="n === currentJuz ? 'page' : undefined"
          class="flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1.5 pt-2.5 pb-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          :class="n === currentJuz ? 'border-playing-ring bg-playing' : 'border-line hover:bg-surface'"
          @click="emit('navigate', juzTarget(n))"
        >
          <span aria-hidden="true" class="max-w-full overflow-hidden font-[HeaderJuz] text-[22px] leading-[1.4] whitespace-nowrap text-fg">{{ juzGlyph(n) }}</span>
          <span class="text-sm font-semibold tabular-nums">ญุซ {{ n }}<span v-if="n === currentJuz" class="sr-only"> กำลังอ่าน</span></span>
          <span class="w-full truncate text-[11px] text-fg-muted">{{ juzStartLabel(n) }}</span>
        </NuxtLink>
      </div>

      <div v-else class="px-4 py-5">
        <HomePageJump
          id="goto-page"
          label="หน้ามุศฮัฟ (1–604)"
          :hint="currentPage ? `ตอนนี้อยู่หน้า ${currentPage}` : undefined"
          round="12"
          @go="go(`/page/${$event}`)"
        />
      </div>
    </div>

    <Transition
      enter-active-class="transition-transform duration-200 ease-out motion-reduce:transition-none"
      leave-active-class="transition-transform duration-150 ease-in motion-reduce:transition-none"
      enter-from-class="translate-x-full"
      leave-to-class="translate-x-full"
    >
      <section v-if="topicsSurah !== null" :aria-label="`หัวข้อใน${nameOf(topicsSurah)}`" class="absolute inset-0 z-10 flex flex-col bg-canvas">
        <TopicsSurahTopicList
          :key="topicsSurah"
          phone
          class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-3"
          :surah="topicsSurah"
          :topics="topicsSurah === currentSurahId ? topics : undefined"
          :current-ayah="topicsSurah === currentSurahId ? currentAyah : undefined"
          @navigate="emit('navigate', $event)"
        />
      </section>
    </Transition>
  </div>
</template>
