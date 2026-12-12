<script setup lang="ts">
withDefaults(defineProps<{ stroke?: number }>(), { stroke: 1.8 });
</script>

<template>
  <!-- Sharing differs by device, so the icon does too: touch screens hand the ayah to other apps (the arrow readers know
       from LINE and Facebook), a mouse-driven screen copies first (the tray with an arrow). Sized from the parent's font-size -->
  <span class="inline-flex size-[1.05em] shrink-0" aria-hidden="true">
    <svg class="size-full mouse:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="stroke" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4v4C6.4 9 4 14.8 3 20c0 .2 5.4-6 10-6v4l8-7z" /></svg>
    <svg class="hidden size-full mouse:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="stroke" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M20 15v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4" /></svg>
  </span>
</template>
