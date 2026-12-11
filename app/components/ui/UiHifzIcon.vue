<script setup lang="ts">
withDefaults(defineProps<{ colored?: boolean; size?: number }>(), { colored: false, size: 21 });
</script>

<template>
  <!-- A page cut into three memorising blocks; colored shows the block tints used in hifz mode -->
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="colored">
      <rect x="4.5" y="3.5" width="15" height="5.5" fill="#facc15" fill-opacity="0.45" stroke="none" />
      <rect x="4.5" y="9" width="15" height="6" fill="#4ade80" fill-opacity="0.45" stroke="none" />
      <rect x="4.5" y="15" width="15" height="5.5" fill="#60a5fa" fill-opacity="0.45" stroke="none" />
    </template>
    <rect x="4" y="3" width="16" height="18" rx="2.5" />
    <path d="M4 9h16" />
    <path d="M4 15h16" />
  </svg>
</template>
