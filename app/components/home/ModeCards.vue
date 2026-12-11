<script setup lang="ts">
import { useLibraryStore } from "~/stores/libraryStore";

const headingId = useId();
const library = useLibraryStore();

// Each mode reopens where the reader last left it; until the library loads (and on the server) the start
const lastIn = (mushaf: boolean) => {
  if (!library.ready) return null;
  const e = library.recent.find((r) => r.path.startsWith("/page") === mushaf);
  return e ? { path: e.path, query: e.query } : null;
};

const modes = computed(() => [
  { key: "reader", to: lastIn(false) ?? "/1", external: false, title: "อ่านพร้อมคำแปล", short: "อ่านคำแปล", sub: "ทีละอายะห์ พร้อมคำอธิบาย" },
  { key: "mushaf", to: lastIn(true) ?? "/page/1", external: false, title: "อ่านแบบมุศฮัฟ", short: "มุศฮัฟ", sub: "เปิดทีละหน้าเหมือนเล่ม" },
  { key: "learn", to: "https://quran.in.th/learn", external: true, title: "เรียนอ่านกิรออะตี", short: "กิรออะตี", sub: "ฝึกอ่านตั้งแต่เริ่มต้น" },
]);
</script>

<template>
  <section :aria-labelledby="headingId" class="px-5 pt-6 lg:px-0 lg:pt-0 lg:pb-5">
    <h2 :id="headingId" class="text-[22px] leading-tight font-bold tracking-[-0.01em] text-fg md:text-2xl">ขอความสันติสุขจงมีแด่ท่าน</h2>
    <p class="mt-1 text-sm text-fg-muted">วันนี้อยากอ่านอัลกุรอานแบบไหน เลือกได้เลย</p>
  <nav aria-label="เลือกวิธีอ่าน" class="mt-4 grid grid-cols-3 gap-2.5 lg:gap-3">
    <NuxtLink
      v-for="m in modes"
      :key="m.key"
      :to="m.to"
      :external="m.external"
      class="flex flex-col items-center gap-2 rounded-2xl bg-surface p-3 text-center sm:text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent sm:flex-row sm:items-center sm:gap-3 sm:p-4"
    >
      <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-accent">
        <svg v-if="m.key === 'reader'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 5h-8M20 9h-5" /><path d="M4 14h16M4 18h11" /><path d="M4 5.5 7 9l3-3.5" />
        </svg>
        <svg v-else-if="m.key === 'mushaf'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 6.5C10.2 5 7.6 4.5 4 4.5v13c3.6 0 6.2.5 8 2 1.8-1.5 4.4-2 8-2v-13c-3.6 0-6.2.5-8 2Z" /><path d="M12 6.5v13" />
        </svg>
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 15.5c1 1 4.5 1 6-1M14.5 8v5" /><circle cx="10" cy="9.5" r=".6" fill="currentColor" />
        </svg>
      </span>
      <span class="flex min-w-0 flex-col items-center sm:items-start">
        <span class="text-[13px] leading-snug font-semibold whitespace-nowrap text-fg sm:hidden">{{ m.short }}</span>
        <span class="hidden text-sm leading-snug font-semibold text-fg sm:block">{{ m.title }}</span>
        <span class="hidden text-xs leading-snug text-fg-muted sm:block">{{ m.sub }}</span>
      </span>
    </NuxtLink>
  </nav>
  </section>
</template>
