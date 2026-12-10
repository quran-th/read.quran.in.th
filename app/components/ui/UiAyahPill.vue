<script setup lang="ts">
defineProps<{ ayahKey: string; tint?: boolean }>();
</script>

<template>
  <span
    class="inline-flex h-[30px] min-w-[34px] items-center justify-center rounded-full border px-2.5 text-[13px] font-semibold tabular-nums"
    :class="tint ? 'border-transparent bg-accent-tint text-accent' : 'border-line text-fg'"
  >
    {{ ayahKey }}
  </span>
</template>
