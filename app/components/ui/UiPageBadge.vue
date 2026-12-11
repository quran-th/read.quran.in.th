<script setup lang="ts">
withDefaults(defineProps<{ number: number; size?: number }>(), { size: 36 });
</script>

<template>
  <!-- A mushaf page with its corner folded, in the same outline style as UiSurahBadge -->
  <span
    class="relative inline-flex shrink-0 items-center justify-center pt-1.5 text-[10.5px] font-semibold tracking-tight tabular-nums text-accent"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg class="absolute inset-0" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
        <path d="M7 5.5h17.5l8.5 8.5v20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-26.5a2 2 0 0 1 2-2Z" />
        <path d="M24.5 5.5v6.5a2 2 0 0 0 2 2h6.5" />
      </g>
    </svg>
    <span class="relative">{{ number }}</span>
  </span>
</template>
