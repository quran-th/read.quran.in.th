<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";

defineProps<{ surah: Surah; current?: boolean; dense?: boolean; to?: string }>();
defineEmits<{ navigate: [path: string] }>();
</script>

<template>
  <li class="border-b border-hairline">
    <div class="flex items-center" :class="current && '-mx-2 rounded-xl bg-playing px-2'">
      <NuxtLink
        :to="to ?? `/${surah.id}`"
        class="flex min-w-0 flex-1 items-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        :class="[dense ? 'min-h-[62px] gap-3 py-1.5' : 'min-h-[68px] gap-3.5 py-2', current && 'rounded-xl']"
        :aria-current="current ? 'page' : undefined"
        @click="$emit('navigate', to ?? `/${surah.id}`)"
      >
        <UiSurahBadge :number="surah.id" />
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="text-base font-semibold text-fg">{{ surah.name_thai }}</span>
          <span class="text-[13px] text-fg-muted">{{ surah.name_meaning_thai }} · {{ surah.verses_count }} อายะห์</span>
        </span>
        <span v-if="current" class="sr-only">กำลังอ่าน</span>
        <span class="sr-only" lang="ar">{{ surah.name_arabic }}</span>
        <span aria-hidden="true" dir="rtl" class="shrink-0 font-[SurahNameV4] text-[22px] leading-none text-fg">{{ getSurahNameGlyph(surah.id) }}</span>
      </NuxtLink>
      <slot />
    </div>
  </li>
</template>
