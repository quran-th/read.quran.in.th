<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";

defineProps<{ surahs: Surah[]; currentId: number }>();
defineEmits<{ navigate: [] }>();
</script>

<template>
  <ol class="flex flex-col gap-0.5 text-sm">
    <li v-for="surah in surahs" :key="surah.id">
      <NuxtLink
        :to="`/${surah.id}`"
        :aria-current="surah.id === currentId ? 'page' : undefined"
        :data-current-surah="surah.id === currentId || undefined"
        class="flex min-h-11 items-center gap-2.5 rounded-[10px] px-2.5 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        :class="surah.id === currentId ? 'bg-surface font-semibold text-accent' : 'text-fg-2'"
        @click="$emit('navigate')"
      >
        <span class="w-[22px] shrink-0 tabular-nums" :class="surah.id !== currentId && 'text-fg-muted'">{{ surah.id }}</span>
        <span class="min-w-0 flex-1 truncate">{{ surah.name_thai }}</span>
      </NuxtLink>
    </li>
  </ol>
</template>
