<script setup lang="ts">
const props = withDefaults(defineProps<{ number: number; size?: number; filled?: boolean }>(), {
  size: 40,
  filled: false,
});
// Three digits (100–114) would touch the star's points at the two-digit size
const fontSize = computed(() => `${props.size * (props.number >= 100 ? 0.27 : 0.325)}px`);
</script>

<template>
  <span
    class="relative inline-flex shrink-0 items-center justify-center font-semibold tabular-nums text-accent"
    :class="number >= 100 && 'tracking-tight'"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize }"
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
