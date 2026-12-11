<script setup lang="ts">
withDefaults(defineProps<{ number: number; size?: number; filled?: boolean }>(), {
  size: 40,
  filled: false,
});
</script>

<template>
  <span
    class="relative inline-flex shrink-0 items-center justify-center text-[13px] font-semibold tabular-nums text-accent"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg class="absolute inset-0" :width="size" :height="size" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="1.4" :class="filled ? 'fill-canvas' : 'fill-none'">
        <rect x="8.5" y="8.5" width="23" height="23" rx="4" />
        <rect x="8.5" y="8.5" width="23" height="23" rx="4" transform="rotate(45 20 20)" />
      </g>
    </svg>
    <span class="relative">{{ number }}</span>
  </span>
</template>
