<script setup lang="ts">
defineProps<{ surahId: number; surahName: string; expanded: boolean }>();
defineEmits<{ expand: [section: "surahs" | "pages" | "bookmarks"] }>();

const itemClass =
  "flex size-11 items-center justify-center rounded-xl text-fg-2 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent";
</script>

<template>
  <nav
    aria-label="สารบัญ (พับอยู่)"
    class="sticky top-16 hidden h-[calc(100dvh-4rem)] w-16 shrink-0 flex-col items-center gap-1.5 self-start border-r border-hairline py-3.5 desk:flex wide:hidden"
  >
    <button
      type="button"
      :class="itemClass"
      aria-label="ขยายแผงสารบัญ"
      title="ขยายแผงสารบัญ"
      :aria-expanded="expanded"
      @click="$emit('expand', 'surahs')"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M9.5 4.5v15M13.5 10l2 2-2 2" /></svg>
    </button>
    <div class="my-1 h-px w-7 bg-hairline" aria-hidden="true" />
    <NuxtLink
      :to="`/${surahId}`"
      :aria-label="`ซูเราะห์ปัจจุบัน: ${surahId} ${surahName} ไปที่อายะห์แรก`"
      :title="`${surahId} · ${surahName}`"
      class="flex size-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-accent"
    >
      <UiSurahBadge :number="surahId" :size="40" filled class="[&_g]:fill-accent-tint" />
    </NuxtLink>
    <button type="button" :class="itemClass" aria-label="ซูเราะห์ทั้งหมด" title="ซูเราะห์ทั้งหมด" @click="$emit('expand', 'surahs')">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
    </button>
    <button type="button" :class="itemClass" aria-label="หน้าและอายะห์ในซูเราะห์นี้" title="ในซูเราะห์นี้" @click="$emit('expand', 'pages')">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><path d="M6 8v8M11 6h9M11 18h9M11 12h6" /></svg>
    </button>
    <button type="button" :class="itemClass" aria-label="ที่คั่น" title="ที่คั่น" @click="$emit('expand', 'bookmarks')">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
    </button>
  </nav>
</template>
