<script setup lang="ts">
/** Opens its content from no height to its own height. Closed content is display:none, so it stays out of the tab order */
defineProps<{ open: boolean }>();
defineOptions({ inheritAttrs: false });
</script>

<template>
  <!-- Opening and closing take the same time, so the height holds steady when one closes as another opens -->
  <Transition
    enter-from-class="grid-rows-[0fr] opacity-0"
    enter-to-class="grid-rows-[1fr]"
    leave-from-class="grid-rows-[1fr]"
    leave-to-class="grid-rows-[0fr] opacity-0"
    enter-active-class="transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
    leave-active-class="transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
  >
    <div v-show="open" class="grid" v-bind="$attrs">
      <div class="min-h-0 overflow-hidden">
        <slot />
      </div>
    </div>
  </Transition>
</template>
