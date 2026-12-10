<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

const library = useLibraryStore();
const quran = useQuranStore();

const entry = computed(() => library.recent[0]);

const view = computed(() => {
  const e = entry.value;
  if (!e) return null;
  const surah = e.surah ? quran.surahs.find((s) => s.id === e.surah) : undefined;
  const page = e.page;
  const meta = [
    e.ayah ? `อายะห์ ${e.ayah}` : null,
    page ? `หน้า ${page}` : null,
    page ? `ญุซ ${juzOfPage(page)}` : null,
  ].filter(Boolean).join(" · ");
  const total = surah?.verses_count ?? 0;
  const progress = surah && e.ayah ? Math.min(e.ayah / total, 1) : page ? page / PAGE_COUNT : 0;
  const caption = surah && e.ayah ? `${e.ayah} / ${total} อายะห์` : page ? `${page} / ${PAGE_COUNT} หน้า` : "";
  return {
    eyebrow: `อ่านต่อ · ${relativeThai(e.at)}`,
    action: "อ่านต่อ",
    title: surah?.name_thai ?? (page ? `หน้ามุศฮัฟ ${page}` : "อ่านต่อ"),
    meta,
    progress,
    caption,
    label: caption ? `อ่านแล้ว ${caption}` : "",
    to: { path: e.path, query: e.query },
  };
});

const card = computed(() => view.value ?? {
  eyebrow: "เริ่มอ่าน",
  action: "เริ่มอ่าน",
  title: quran.surahs.find((s) => s.id === 1)?.name_thai ?? "อัล-ฟาติฮะฮ์",
  meta: "ซูเราะห์แรกของอัลกุรอาน",
  progress: 0,
  caption: "7 อายะห์",
  label: "",
  to: { path: "/1", query: undefined },
});
</script>

<template>
  <section aria-label="อ่านต่อ" class="px-5 pt-4 lg:px-0 lg:pt-0">
    <ClientOnly>
      <div class="flex h-[188px] flex-col rounded-[20px] bg-surface p-[18px]">
        <div class="text-[13px] text-fg-muted">{{ card.eyebrow }}</div>
        <div class="mt-0.5 text-[26px] font-bold leading-[1.35] tracking-[-0.02em] text-fg">{{ card.title }}</div>
        <div class="text-sm text-fg-muted">{{ card.meta }}</div>
        <div
          class="mt-auto h-1 rounded-sm bg-line"
          role="img"
          :aria-label="card.label || 'ความคืบหน้า'"
        >
          <div class="h-1 rounded-sm bg-accent" :style="{ width: `${card.progress ? Math.max(card.progress * 100, 1) : 0}%` }" />
        </div>
        <div class="mt-3 flex items-center justify-between">
          <span class="text-[13px] text-fg-muted">{{ card.caption }}</span>
          <NuxtLink
            :to="card.to"
            class="flex h-11 items-center gap-1.5 rounded-full bg-fg px-[18px] text-sm font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {{ card.action }}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </NuxtLink>
        </div>
      </div>
      <template #fallback>
        <div class="h-[188px] rounded-[20px] bg-surface" aria-hidden="true" />
      </template>
    </ClientOnly>
  </section>
</template>
