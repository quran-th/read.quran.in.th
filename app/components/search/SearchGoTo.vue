<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useMushafStore } from "~/stores/mushafStore";
import { useQuranStore } from "~/stores/quranStore";

/** mushaf: a surah or ayah opens on its Mushaf page, so the reader stays in the Mushaf */
const props = defineProps<{ mushaf?: boolean }>();
const emit = defineEmits<{ navigate: [] }>();

const route = useRoute();
const library = useLibraryStore();
const mushafStore = useMushafStore();
const { surahs } = storeToRefs(useQuranStore());
const nameOf = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? "";

const currentSurah = computed(() => {
  if (props.mushaf) return mushafStore.currentPageVerseKeys[0]?.split(":")[0] ?? "";
  return typeof route.params.id === "string" ? route.params.id : "";
});
const surahInput = ref(currentSurah.value);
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

async function openAyah(surah: number, ayah = 1) {
  let path = ayah > 1 ? `/${surah}/${ayah}` : `/${surah}`;
  if (props.mushaf) {
    const page = await mushafStore.getVersePage(`${surah}:${ayah}`).catch(() => null);
    if (page) path = `/page/${page}?ayah=${surah}:${ayah}`;
  }
  emit("navigate");
  await navigateTo(path);
}

function submit() {
  formError.value = "";
  if (!formSurah.value) {
    formError.value = "ใส่เลขซูเราะห์ 1–114";
    return;
  }
  if (!ayahInput.value.trim()) return openAyah(formSurah.value);
  const loc = parseLocation(`${formSurah.value}:${toAsciiDigits(ayahInput.value)}`);
  if (!loc || !("surah" in loc)) {
    formError.value = `อายะห์ที่ถูกต้องคือ ${ayahRange.value}`;
    return;
  }
  return openAyah(loc.surah, loc.ayah);
}

interface Shortcut { key: string; label: string; icon?: "clock" | "bookmark"; go: () => unknown }
const shortcuts = computed<Shortcut[]>(() => {
  const list: Shortcut[] = [];
  // The page being read is the newest read, so it is left out
  const recent = library.ready ? library.recent.find((r) => r.path !== route.path) : undefined;
  if (recent) {
    const label = recent.surah && recent.ayah
      ? `อ่านต่อ ${recent.surah}:${recent.ayah}`
      : recent.page ? `อ่านต่อ หน้า ${recent.page}` : "";
    if (label) {
      list.push({ key: "recent", label, icon: "clock", go: () => {
        emit("navigate");
        return navigateTo({ path: recent.path, query: recent.query });
      } });
    }
  }
  const bookmark = library.ready ? library.bookmarks.find((b) => b.kind === "ayah" && b.surah && b.ayah) : undefined;
  if (bookmark?.surah && bookmark.ayah) {
    const { surah, ayah } = bookmark;
    list.push({ key: "bookmark", label: `${nameOf(surah)} ${surah}:${ayah}`.trim(), icon: "bookmark", go: () => openAyah(surah, ayah) });
  }
  list.push({ key: "kursi", label: "อายะตุลกุรสีย์ 2:255", go: () => openAyah(2, 255) });
  list.push({ key: "yasin", label: nameOf(36) || "ยาซีน", go: () => openAyah(36) });
  return list;
});
</script>

<template>
  <section aria-label="ไปที่อายะห์" class="flex flex-col gap-3">
    <form class="flex items-end gap-2" novalidate @submit.prevent="submit">
      <label class="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-muted">
        ซูเราะห์
        <input
          v-model="surahInput"
          inputmode="numeric"
          autocomplete="off"
          placeholder="1–114"
          class="h-11 min-w-0 rounded-xl border border-line bg-canvas px-3 text-base text-fg placeholder:text-fg-muted focus-visible:outline-2 focus-visible:outline-accent"
        >
      </label>
      <label class="flex min-w-0 flex-1 flex-col gap-1 text-xs text-fg-muted">
        <span>อายะห์<template v-if="ayahRange"> ({{ ayahRange }})</template></span>
        <input
          v-model="ayahInput"
          inputmode="numeric"
          autocomplete="off"
          class="h-11 min-w-0 rounded-xl border border-line bg-canvas px-3 text-base text-fg focus-visible:outline-2 focus-visible:outline-accent"
        >
      </label>
      <button type="submit" class="h-11 rounded-xl bg-fg px-[18px] text-[15px] font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        ไป
      </button>
    </form>
    <p v-if="formError" role="alert" class="-mt-1 text-[13px] font-medium">{{ formError }}</p>

    <div class="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-5 md:px-5 [&::-webkit-scrollbar]:hidden">
      <button
        v-for="chip in shortcuts"
        :key="chip.key"
        type="button"
        class="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-3 text-[13px] transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        @click="chip.go"
      >
        <svg v-if="chip.icon === 'clock'" class="text-accent" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
        <svg v-else-if="chip.icon === 'bookmark'" class="text-fg-2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
        {{ chip.label }}
      </button>
    </div>
  </section>
</template>
