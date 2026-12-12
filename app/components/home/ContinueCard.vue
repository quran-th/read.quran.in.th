<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

const library = useLibraryStore();
const quran = useQuranStore();

const entry = computed(() => library.recent[0]);

// A Mushaf-page entry stores only its page; the surah and ayah it opens on come from the shared page mapping
interface PageSpan { page: number; verseFrom: number; verseTo: number }
const isPageEntry = computed(() => !!entry.value?.page && !entry.value.surah);
const { data: pageMapping, execute: loadMapping } = useLazyAsyncData<Record<string, PageSpan[]>>(
  "global-surah-page-mapping",
  () => $fetch(`${useRuntimeConfig().public.assetsBaseUrl}/quran-pages/surah-page-mapping.json`),
  { server: false, immediate: false },
);
watch(isPageEntry, (page) => {
  if (page && !pageMapping.value) loadMapping();
}, { immediate: true });

function startOfPage(page: number): { surah: number; ayah: number } | null {
  const map = pageMapping.value;
  if (!map) return null;
  for (const [surah, spans] of Object.entries(map)) {
    const span = spans.find((p) => p.page === page);
    if (span) return { surah: Number(surah), ayah: span.verseFrom };
  }
  return null;
}

const view = computed(() => {
  const e = entry.value;
  if (!e) return null;
  // Book mode remembers the exact ayah ("2:283"); plain Mushaf pages open at the page's first ayah
  const bookAyah = typeof e.query?.ayah === "string" ? e.query.ayah.split(":").map(Number) : null;
  const at = e.surah
    ? { surah: e.surah, ayah: e.ayah }
    : bookAyah?.[0] ? { surah: bookAyah[0], ayah: bookAyah[1] } : e.page ? startOfPage(e.page) : null;
  const surah = at ? quran.surahs.find((s) => s.id === at.surah) : undefined;
  const ayah = at?.ayah;
  const page = e.page;
  const meta = [
    ayah ? `อายะห์ ${ayah}` : null,
    page ? `ญุซ ${juzOfPage(page)}` : null,
  ].filter(Boolean).join(" · ");
  const total = surah?.verses_count ?? 0;
  const progress = surah && ayah ? Math.min(ayah / total, 1) : 0;
  const caption = surah && ayah ? `${ayah} / ${total} อายะห์` : "";
  return {
    eyebrow: `อ่านต่อ · ${relativeThai(e.at)}`,
    action: "อ่านต่อ",
    title: surah?.name_thai ?? "อ่านต่อ",
    meta,
    progress,
    caption,
    label: caption ? `อ่านแล้ว ${caption}` : "",
    to: { path: e.path, query: e.query },
    // Listening starts from a link only in the surah reader; a Mushaf-page entry keeps to reading
    listen: surah && !e.path.startsWith("/page") ? { path: `/${surah.id}/${e.ayah ?? 1}`, query: { play: null } } : null,
  };
});

const card = computed(() => view.value ?? {
  eyebrow: "เริ่มต้นที่นี่",
  action: "เริ่มอ่าน",
  title: quran.surahs.find((s) => s.id === 1)?.name_thai ?? "อัล-ฟาติฮะฮ์",
  meta: "ปฐมบท ซูเราะห์ลำดับที่ 1",
  hint: "หรือเลือกจากรายการด้านล่าง",
  progress: null,
  caption: "7 อายะห์",
  label: "",
  to: { path: "/1", query: undefined },
  listen: { path: "/1", query: { play: null } },
});
</script>

<template>
  <section aria-label="อ่านต่อ" class="px-5 pt-4 lg:px-0 lg:pt-0">
    <ClientOnly>
      <div class="relative isolate flex h-[188px] flex-col overflow-hidden rounded-[20px] bg-surface p-[18px]">
        <HomeQuranMark class="pointer-events-none absolute -right-6 -top-5 -z-10 size-[190px] text-fg opacity-[0.06]" />
        <div class="text-[13px] text-fg-muted">{{ card.eyebrow }}</div>
        <div class="mt-0.5 text-[26px] font-bold leading-[1.35] tracking-[-0.02em] text-fg">{{ card.title }}</div>
        <div class="text-sm text-fg-muted">{{ card.meta }}</div>
        <div v-if="'hint' in card" class="text-sm text-fg-muted">{{ card.hint }}</div>
        <div
          v-if="card.progress !== null"
          class="mt-auto h-1 rounded-sm bg-line"
          role="img"
          :aria-label="card.label || 'ความคืบหน้า'"
        >
          <div class="h-1 rounded-sm bg-accent" :style="{ width: `${card.progress ? Math.max(card.progress * 100, 1) : 0}%` }" />
        </div>
        <div class="flex items-center justify-between" :class="card.progress === null ? 'mt-auto' : 'mt-3'">
          <span class="text-[13px] text-fg-muted">{{ card.caption }}</span>
          <div class="flex items-center gap-2">
            <NuxtLink
              v-if="card.listen"
              :to="card.listen"
              :aria-label="`ฟัง${card.title}`"
              class="flex h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" /></svg>
              ฟัง
            </NuxtLink>
            <NuxtLink
              :to="card.to"
              class="flex h-11 items-center gap-1.5 rounded-full bg-fg px-[18px] text-sm font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {{ card.action }}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </NuxtLink>
          </div>
        </div>
      </div>
      <template #fallback>
        <div class="h-[188px] rounded-[20px] bg-surface" aria-hidden="true" />
      </template>
    </ClientOnly>
  </section>
</template>
