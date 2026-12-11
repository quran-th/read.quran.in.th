<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";
import { useLibraryStore, type Bookmark } from "~/stores/libraryStore";

const props = defineProps<{ surahs: Surah[] }>();
defineEmits<{ navigate: [] }>();
const { openLibrary } = useLibraryDrawer();

const SHOWN = 4;
const library = useLibraryStore();
// The lists live on the device only: empty on the server and until the app has mounted
const latest = computed(() => (library.ready ? library.bookmarks.slice(0, SHOWN) : []));

// Same destinations as the bookmark list in /library
function link(b: Bookmark) {
  if (b.kind === "ayah") return `/${b.surah}/${b.ayah}`;
  if (b.mode === "book" && b.surah && b.ayah) {
    return { path: `/page/${b.page}`, query: { mode: "book", ayah: `${b.surah}:${b.ayah}` } };
  }
  return `/page/${b.page}`;
}

function label(b: Bookmark) {
  if (b.kind === "ayah") {
    const name = props.surahs.find((s) => s.id === b.surah)?.name_thai ?? `ซูเราะห์ ${b.surah}`;
    return { title: name, meta: `${b.surah}:${b.ayah}` };
  }
  return { title: `หน้า ${b.page}`, meta: b.mode === "book" ? "สองภาษา" : "มุศฮัฟ" };
}
</script>

<template>
  <div class="flex flex-col gap-0.5 text-sm">
    <NuxtLink
      v-for="b in latest"
      :key="b.key"
      :to="link(b)"
      class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-2.5 text-fg-2 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      @click="$emit('navigate')"
    >
      <svg class="shrink-0 text-fg-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
      <span class="min-w-0 flex-1 truncate">{{ label(b).title }}</span>
      <span class="shrink-0 text-xs text-fg-muted tabular-nums">{{ label(b).meta }}</span>
    </NuxtLink>
    <p v-if="library.ready && !latest.length" class="px-2.5 py-1 text-[13px] text-fg-muted">ยังไม่มีที่คั่น</p>
    <a
      href="/library"
      aria-haspopup="dialog"
      class="flex min-h-11 items-center rounded-[10px] px-2.5 text-[13px] font-semibold text-fg transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      @click="openLibrary($event, 'bookmarks'); $emit('navigate')"
    >
      ดูทั้งหมดในคลังของฉัน →
    </a>
  </div>
</template>
