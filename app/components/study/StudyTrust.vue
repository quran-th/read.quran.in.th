<script setup lang="ts">
/** Source line plus "why trust this" and "report a problem", at the foot of every content card */
const props = defineProps<{ source: string; id: string }>();
const emit = defineEmits<{ report: [] }>();

const open = ref(false);
const panelId = computed(() => `${props.id}-why`);
</script>

<template>
  <div class="flex flex-col gap-2 border-t border-line pt-2.5">
    <p class="text-xs leading-[1.6] text-fg-muted">ที่มา: {{ source }}</p>
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="relative inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-line bg-canvas px-3 text-[13px] font-semibold text-fg before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-accent"
        :aria-expanded="open"
        :aria-controls="panelId"
        @click="open = !open"
      >
        ทำไมเชื่อได้
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
          class="transition-transform motion-reduce:transition-none"
          :class="open && 'rotate-180'"
        ><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <button
        type="button"
        class="relative inline-flex h-10 items-center rounded-[10px] px-3 text-[13px] font-medium text-fg-muted before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
        @click="emit('report')"
      >
        รายงานปัญหา
      </button>
    </div>
    <div v-show="open" :id="panelId" class="rounded-xl bg-canvas p-3 text-[13px] leading-[1.7] text-fg-2">
      <slot />
    </div>
  </div>
</template>
