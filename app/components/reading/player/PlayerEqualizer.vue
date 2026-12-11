<script setup lang="ts">
withDefaults(defineProps<{ playing: boolean; size?: "sm" | "md" }>(), { size: "md" });
</script>

<template>
  <span
    aria-hidden="true"
    class="flex shrink-0 items-end gap-0.5"
    :class="[size === 'sm' ? 'h-3' : 'h-4', playing && 'eq-bars']"
  >
    <span
      v-for="i in 3"
      :key="i"
      class="rounded-[1px]"
      :class="[
        size === 'sm' ? 'w-0.5' : 'w-[3px]',
        playing ? ['bg-neon', size === 'sm' ? 'h-3' : 'h-4'] : ['bg-[#6b6b70]', size === 'sm' ? 'h-1' : 'h-1.5'],
      ]"
    />
  </span>
</template>
