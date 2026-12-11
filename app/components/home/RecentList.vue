<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

const library = useLibraryStore();
const quran = useQuranStore();

const rows = computed(() =>
  library.recent.slice(0, 5).map((e) => {
    const surah = e.surah ? quran.surahs.find((s) => s.id === e.surah) : undefined;
    const isPage = e.kind === "page" || !e.surah;
    return {
      key: e.key,
      to: { path: e.path, query: e.query },
      isPage,
      badge: isPage ? e.page ?? 0 : e.surah ?? 0,
      title: isPage ? `หน้า ${e.page}` : surah?.name_thai ?? `ซูเราะห์ที่ ${e.surah}`,
      detail: isPage
        ? e.mode === "book" ? "สองภาษา" : "มุศฮัฟ"
        : [e.ayah ? `อายะห์ ${e.ayah}` : null, e.page ? `หน้า ${e.page}` : null].filter(Boolean).join(" · "),
      when: relativeThai(e.at),
    };
  }),
);
</script>

<template>
  <ClientOnly>
    <section v-if="rows.length" aria-labelledby="home-recent" class="pt-6">
      <h2 id="home-recent" class="mb-2 text-[13px] font-normal text-fg-muted">อ่านล่าสุด</h2>
      <ul class="m-0 flex list-none flex-col p-0">
        <li v-for="row in rows" :key="row.key">
          <NuxtLink :to="row.to" class="-mx-2.5 flex min-h-[56px] items-center gap-3 rounded-[14px] px-2.5 py-1.5 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <span class="flex w-9 shrink-0 justify-center">
              <UiPageBadge v-if="row.isPage" :number="row.badge" aria-hidden="true" />
              <UiSurahBadge v-else :number="row.badge" :size="36" aria-hidden="true" />
            </span>
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="truncate text-[15px] font-medium text-fg">{{ row.title }}</span>
              <span v-if="row.detail" class="truncate text-xs tabular-nums text-fg-muted">{{ row.detail }}</span>
            </span>
            <span class="shrink-0 text-xs text-fg-muted">{{ row.when }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </ClientOnly>
</template>
