<script setup lang="ts">
const query = defineModel<string>({ required: true });
defineProps<{ inputId: string }>();
const emit = defineEmits<{ recognize: [] }>();

const input = ref<HTMLInputElement | null>(null);
const recognizeEnabled = useRuntimeConfig().public.verseFinder !== false;

function clear() {
  query.value = "";
  input.value?.focus();
}

defineExpose({ input });
</script>

<template>
  <div class="flex h-12 flex-1 items-center gap-2 rounded-[14px] border border-line bg-canvas px-3 transition-[border-color,box-shadow] focus-within:border-accent/50 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_12%,transparent)]">
    <label :for="inputId" class="sr-only">ค้นหา</label>
    <svg class="shrink-0 text-fg-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    <input
      :id="inputId"
      ref="input"
      v-model="query"
      type="search"
      enterkeyhint="search"
      autocomplete="off"
      placeholder="ชื่อซูเราะห์ หรือ 2:255"
      class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted [&::-webkit-search-cancel-button]:hidden"
    >
    <button
      v-if="query"
      type="button"
      aria-label="ล้างคำค้น"
      class="-mr-1.5 flex size-11 items-center justify-center rounded-full text-fg-muted focus-visible:outline-2 focus-visible:outline-accent"
      @click="clear"
    >
      <span class="flex size-8 items-center justify-center rounded-full bg-surface-2">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </span>
    </button>
    <UiIconButton v-else-if="recognizeEnabled" aria-label="ค้นหาจากเสียง" class="-mr-2 shrink-0 text-fg-2" @click="emit('recognize')">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
    </UiIconButton>
  </div>
</template>
