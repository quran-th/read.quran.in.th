<script setup lang="ts">
const NuxtLink = resolveComponent("NuxtLink");

defineProps<{ to?: string }>();
</script>

<template>
  <component
    :is="to ? NuxtLink : 'button'"
    :to="to"
    :type="to ? undefined : 'button'"
    class="relative inline-flex h-[38px] before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] items-center gap-1.5 rounded-full border border-fg px-3.5 text-[13px] font-semibold text-fg transition-opacity active:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
  >
    <slot />
  </component>
</template>
