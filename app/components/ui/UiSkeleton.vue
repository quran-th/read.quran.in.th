<script setup lang="ts">
/** `dark`: over the share sheet's ink backdrop */
withDefaults(defineProps<{ tone?: "surface" | "surface-2" | "dark" }>(), { tone: "surface" });
</script>

<template>
  <div
    aria-hidden="true"
    class="ui-skeleton relative overflow-hidden"
    :class="{ 'bg-surface': tone === 'surface', 'bg-surface-2': tone === 'surface-2', 'ui-skeleton-dark bg-white/[0.07]': tone === 'dark' }"
  />
</template>

<style scoped>
.ui-skeleton::after {
  content: "";
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-canvas) 55%, transparent), transparent);
  animation: ui-skeleton-shimmer 1.6s ease-in-out infinite;
}
.ui-skeleton-dark::after {
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.06), transparent);
}
@keyframes ui-skeleton-shimmer {
  to {
    transform: translateX(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ui-skeleton::after {
    animation: none;
    display: none;
  }
}
</style>
