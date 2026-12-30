<script setup lang="ts">
defineProps<{ surahId: number; surahName: string; expanded: boolean }>();
defineEmits<{ expand: [section: "surahs" | "pages" | "bookmarks"] }>();

const PIN_KEY = "reader:rail-pinned";
/** Auto-hide by default: the rail widens with labels only on hover. Pinned, it stays wide and the page makes room */
const pinned = ref(false);
onMounted(() => {
  pinned.value = localStorage.getItem(PIN_KEY) === "1";
});
function togglePin() {
  pinned.value = !pinned.value;
  localStorage.setItem(PIN_KEY, pinned.value ? "1" : "0");
}

const rowClass =
  "flex h-11 w-full shrink-0 items-center gap-3 rounded-xl px-2.5 text-fg-2 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";
// Labels show while the rail is pinned or widened (hover or keyboard focus), never while the panel is open
const labelClass = computed(() => [
  "truncate whitespace-nowrap text-sm transition-opacity duration-150",
  pinned.value ? "opacity-100" : "opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100",
]);
</script>

<template>
  <!-- Unpinned, the 64px placeholder keeps the page still and the rail widens over the content -->
  <nav
    aria-label="สารบัญ"
    class="sticky top-16 z-[61] hidden h-[calc(100dvh-4rem)] shrink-0 self-start transition-[width] duration-200 motion-reduce:transition-none desk:block wide:hidden"
    :class="pinned ? 'w-60' : 'w-16'"
  >
    <div
      class="group/rail absolute inset-y-0 left-0 flex w-16 flex-col gap-1.5 overflow-hidden border-r border-hairline bg-canvas px-2.5 py-3.5 transition-[width,border-radius] duration-200 motion-reduce:transition-none"
      :class="expanded ? '' : pinned ? 'w-60' : 'hover:w-60 hover:rounded-r-[20px] hover:delay-150 focus-within:w-60 focus-within:rounded-r-[20px]'"
    >
      <button
        type="button"
        :class="rowClass"
        :aria-label="pinned ? 'ยุบแถบข้าง' : 'ปักหมุดแถบข้าง'"
        :aria-pressed="pinned"
        @click="togglePin"
      >
        <svg class="shrink-0 transition-transform duration-200" :class="pinned && 'rotate-180'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15M13.5 10l2 2-2 2" /></svg>
        <span v-if="!expanded" :class="labelClass" aria-hidden="true">{{ pinned ? "ยุบแถบข้าง" : "ปักหมุดแถบข้าง" }}</span>
      </button>
      <div class="mx-1.5 my-1 h-px shrink-0 bg-hairline" aria-hidden="true" />
      <NuxtLink to="/" :class="rowClass" aria-label="กลับหน้าหลัก">
        <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-6h4v6" /></svg>
        <span v-if="!expanded" :class="labelClass" aria-hidden="true">กลับหน้าหลัก</span>
      </NuxtLink>
      <NuxtLink
        :to="`/${surahId}`"
        :aria-label="`ซูเราะห์ปัจจุบัน: ${surahId} ${surahName} ไปที่อายะห์แรก`"
        class="-mx-0.5 flex h-11 shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-accent"
      >
        <UiSurahBadge :number="surahId" :size="40" filled class="[&_g]:fill-accent-tint" />
        <span v-if="!expanded" :class="[labelClass, 'font-semibold text-fg']" aria-hidden="true">{{ surahName }}</span>
      </NuxtLink>
      <button type="button" :class="rowClass" aria-label="ซูเราะห์ทั้งหมด" @click="$emit('expand', 'surahs')">
        <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
        <span v-if="!expanded" :class="labelClass" aria-hidden="true">ซูเราะห์ทั้งหมด</span>
      </button>
      <button type="button" :class="rowClass" aria-label="หัวข้อในซูเราะห์นี้" @click="$emit('expand', 'pages')">
        <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><path d="M6 8v8M11 6h9M11 18h9M11 12h6" /></svg>
        <span v-if="!expanded" :class="labelClass" aria-hidden="true">ในซูเราะห์นี้</span>
      </button>
      <button type="button" :class="rowClass" aria-label="ที่คั่น" @click="$emit('expand', 'bookmarks')">
        <svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
        <span v-if="!expanded" :class="labelClass" aria-hidden="true">ที่คั่น</span>
      </button>
    </div>
  </nav>
</template>
