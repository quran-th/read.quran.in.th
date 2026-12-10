<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

const library = useLibraryStore();
const quran = useQuranStore();

const rows = computed(() =>
  library.recent.slice(0, 5).map((e) => {
    const surah = e.surah ? quran.surahs.find((s) => s.id === e.surah) : undefined;
    return {
      key: e.key,
      to: { path: e.path, query: e.query },
      title: surah?.name_thai ?? (e.page ? `หน้ามุศฮัฟ ${e.page}` : "อ่านต่อ"),
      detail: [e.ayah ? `อายะห์ ${e.ayah}` : null, relativeThai(e.at)].filter(Boolean).join(" · "),
    };
  }),
);
</script>

<template>
  <ClientOnly>
    <section v-if="rows.length" aria-labelledby="home-recent" class="pt-6">
      <div class="mb-1">
        <h2 id="home-recent" class="text-[13px] font-normal text-fg-muted">อ่านล่าสุด</h2>
      </div>
      <ul class="m-0 list-none p-0">
        <li v-for="row in rows" :key="row.key" class="border-b border-hairline last:border-b-0">
          <NuxtLink :to="row.to" class="flex min-h-[52px] flex-col justify-center py-1.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <span class="truncate text-[15px] font-semibold text-fg">{{ row.title }}</span>
            <span class="truncate text-xs text-fg-muted">{{ row.detail }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </ClientOnly>
</template>
