<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";

defineProps<{ surahs: Surah[]; currentId: number; topicsId: number | null; flyoutId: string }>();
defineEmits<{ navigate: []; topics: [surah: number] }>();
</script>

<template>
  <ol class="flex flex-col gap-0.5 text-sm">
    <li v-for="surah in surahs" :key="surah.id" class="group/row relative">
      <NuxtLink
        :to="`/${surah.id}`"
        :aria-current="surah.id === currentId ? 'page' : undefined"
        :data-current-surah="surah.id === currentId || undefined"
        class="flex min-h-11 items-center gap-2.5 rounded-[10px] pr-11 pl-2.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        :class="[surah.id === currentId ? 'font-semibold text-accent' : 'text-fg-2', (surah.id === currentId || surah.id === topicsId) && 'bg-surface']"
        @click="$emit('navigate')"
      >
        <span class="w-[22px] shrink-0 tabular-nums" :class="surah.id !== currentId && 'text-fg-muted'">{{ surah.id }}</span>
        <span class="min-w-0 flex-1 truncate">{{ surah.name_thai }}</span>
      </NuxtLink>
      <!-- Shown on hover or focus and on touch screens; otherwise only on the open flyout's row, or the surah being read while none is open -->
      <button
        type="button"
        :data-topics-for="surah.id"
        :aria-label="`หัวข้อใน${surah.name_thai}`"
        :aria-expanded="surah.id === topicsId"
        :aria-controls="surah.id === topicsId ? flyoutId : undefined"
        class="absolute top-0 right-0 flex size-11 items-center justify-center rounded-[10px] transition-[opacity,color] hover:text-fg focus-visible:opacity-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent group-hover/row:opacity-100 pointer-coarse:opacity-100"
        :class="surah.id === topicsId ? 'text-accent opacity-100' : surah.id === currentId && topicsId === null ? 'text-fg-muted opacity-100' : 'text-fg-muted opacity-0'"
        @click="$emit('topics', surah.id)"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M4 12h7M4 17h9" /><path d="m16 9 3 3-3 3" /></svg>
      </button>
    </li>
  </ol>
</template>
