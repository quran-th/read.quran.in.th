<script setup lang="ts">
import type { LandingVerse } from './LandingHero.vue'

defineProps<{ verse: LandingVerse | null }>()
</script>

<template>
  <section aria-label="ปิดท้าย" class="px-6 pb-[72px]">
    <div class="mx-auto flex max-w-[1200px] flex-col items-center gap-3.5 rounded-[32px] bg-surface px-6 py-12 text-center sm:px-8 md:py-16">
      <template v-if="verse">
        <QuranHafsAyah :words="verse.words" :fallback="verse.content" class="justify-center! text-[28px]! leading-[2]! sm:text-[32px]!" />
        <p class="m-0 max-w-[640px] font-reading text-lg leading-[1.7] text-fg-2">“{{ verse.translation }}”</p>
        <span class="text-[13px] text-fg-muted">ศอด 38:29</span>
      </template>
      <NuxtLink to="/" class="mt-2.5 flex h-[52px] items-center rounded-full bg-fg px-7 text-base font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">เริ่มอ่านเลย</NuxtLink>
    </div>
  </section>
</template>
