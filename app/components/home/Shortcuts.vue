<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";
import { bookmarkColor, bookmarkHex, useLibraryStore, type Bookmark } from "~/stores/libraryStore";
import { useQuranStore } from "~/stores/quranStore";

const library = useLibraryStore();
const quran = useQuranStore();
const { openLibrary } = useLibraryDrawer();

const byNewest = <T extends { at: number }>(list: T[]) => [...list].sort((a, b) => b.at - a.at);

function surahName(id?: number) {
  const name = id ? quran.surahs.find((s) => s.id === id)?.name_thai : undefined;
  return name ? `ซูเราะห์${name}` : `ซูเราะห์ที่ ${id}`;
}

// Same destinations as the library list (LibraryContent)
function bookmarkRow(b: Bookmark): { title: string; detail: string; to: RouteLocationRaw } {
  if (b.kind === "ayah") return { title: `${surahName(b.surah)} อายะห์ ${b.ayah}`, detail: `หน้า ${b.page}`, to: `/${b.surah}/${b.ayah}` };
  if (b.mode === "book" && b.surah && b.ayah) {
    const isPage = b.key.startsWith("p:");
    return {
      title: isPage ? `หน้า ${b.page}` : `${surahName(b.surah)} อายะห์ ${b.ayah}`,
      detail: isPage ? `สองภาษา · ${surahName(b.surah)} อายะห์ ${b.ayah}` : `สองภาษา · หน้า ${b.page}`,
      to: { path: `/page/${b.page}`, query: { mode: "book", ayah: `${b.surah}:${b.ayah}` } },
    };
  }
  return { title: `หน้า ${b.page}`, detail: "มุศฮัฟ", to: `/page/${b.page}` };
}

// A finished page is no longer "to continue", so the newest page still being memorised is offered
const memorising = computed(() => byNewest(library.memorise).find((m) => !m.doneAt));

const bookmarks = computed(() =>
  byNewest(library.bookmarks).slice(0, 3).map((b) => ({ key: b.key, icon: b.icon, hex: bookmarkHex(bookmarkColor(b)), ...bookmarkRow(b) })),
);

const visible = computed(() => library.ready && (!!memorising.value || bookmarks.value.length > 0));
</script>

<template>
  <ClientOnly>
    <section v-if="visible" aria-labelledby="home-shortcuts" class="px-5 pt-6 lg:px-0">
      <div class="mb-2 flex items-center justify-between">
        <h2 id="home-shortcuts" class="text-[13px] font-normal text-fg-muted">ทางลัดของฉัน</h2>
        <a href="/library" aria-haspopup="dialog" class="-my-3 -mr-2 inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent" @click="openLibrary($event, 'bookmarks')">ดูทั้งหมด →</a>
      </div>
      <ul class="m-0 grid list-none grid-cols-1 rounded-[20px] bg-surface p-1.5 md:grid-cols-2 lg:grid-cols-1">
        <li v-if="memorising">
          <NuxtLink :to="`/page/${memorising.page}`" class="flex min-h-[56px] items-center gap-3 rounded-[14px] px-2.5 py-1.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <span class="flex w-9 shrink-0 justify-center">
              <UiHifzIcon colored :size="28" class="text-fg-2" />
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-[15px] font-medium tabular-nums text-fg">ท่องจำต่อ · หน้า {{ memorising.page }}</span>
              <span class="truncate text-xs tabular-nums text-fg-muted">ญุซ {{ juzOfPage(memorising.page) }}</span>
            </span>
          </NuxtLink>
        </li>
        <li v-for="row in bookmarks" :key="row.key">
          <NuxtLink :to="row.to" class="flex min-h-[56px] items-center gap-3 rounded-[14px] px-2.5 py-1.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <span class="flex w-9 shrink-0 justify-center">
              <span class="flex size-9 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: row.hex }" aria-hidden="true">
                <ReadingBookmarkIcon :name="row.icon" solid class="size-3.5" />
              </span>
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="truncate text-[15px] font-medium text-fg">{{ row.title }}</span>
              <span class="truncate text-xs tabular-nums text-fg-muted">{{ row.detail }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </ClientOnly>
</template>
