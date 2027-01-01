<script setup lang="ts">
/** A setting collapsed to its current value; the choices open under it */
const props = defineProps<{
  label: string;
  value: string;
  /** Not at its usual value: shown in neon, so it is noticed while collapsed */
  changed?: boolean;
  /** Why the setting can't be used right now */
  lockedNote?: string;
}>();
const open = defineModel<boolean>("open", { required: true });

const panelId = useId();
const expanded = computed(() => open.value && !props.lockedNote);
</script>

<template>
  <div class="border-b border-white/10 transition-opacity motion-reduce:transition-none" :class="lockedNote && 'opacity-50'" :inert="!!lockedNote">
    <button
      type="button"
      :aria-expanded="expanded"
      :aria-controls="panelId"
      class="flex min-h-12 w-full items-center gap-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-neon"
      @click="open = !open"
    >
      <span class="flex flex-1 flex-col leading-[1.45]">
        <span>{{ label }}</span>
        <span v-if="lockedNote" class="text-xs text-on-dark-muted">{{ lockedNote }}</span>
      </span>
      <span class="min-w-0 truncate font-semibold transition-colors motion-reduce:transition-none" :class="changed ? 'text-neon' : 'text-white'">{{ value }}</span>
      <svg class="shrink-0 text-on-dark-muted transition-transform duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none" :class="expanded && 'rotate-180'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <UiCollapse :id="panelId" :open="expanded">
      <div class="flex flex-col gap-2 pb-3">
        <slot />
      </div>
    </UiCollapse>
  </div>
</template>
