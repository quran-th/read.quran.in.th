<script setup lang="ts">
const NuxtLink = resolveComponent("NuxtLink");

// Optional in the type so both `aria-label` and `:aria-label` callers type-check; icon-only, so a name is required at runtime
const props = defineProps<{ ariaLabel?: string; to?: string; href?: string }>();
if (import.meta.dev && !props.ariaLabel) console.warn("UiIconButton: aria-label is required");
</script>

<template>
  <component
    :is="to ? NuxtLink : href ? 'a' : 'button'"
    :to="to"
    :href="href"
    :type="to || href ? undefined : 'button'"
    :aria-label="ariaLabel"
    class="inline-flex size-11 items-center justify-center rounded-full text-fg-muted transition-[background-color,transform] duration-100 hover:bg-surface-2 active:scale-[0.92] active:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
  >
    <slot />
  </component>
</template>
