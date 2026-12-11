<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

defineProps<{ currentSurahId?: number; currentPage?: number; mode?: "verse" | "mushaf" }>();
defineEmits<{ navigate: [path: string] }>();

const panel = ref<HTMLElement | null>(null);

function close() {
  open.value = false;
}

useScrollLock(open);
useFocusTrap(panel, open);
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[100] md:flex md:items-center md:justify-center md:p-6" @keydown.esc="close">
      <div class="absolute inset-0 hidden bg-night/30 md:block" aria-hidden="true" @click="close" />
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        aria-label="ไปที่"
        class="relative flex h-full w-full flex-col bg-canvas font-sans md:h-[min(720px,80dvh)] md:max-w-[640px] md:overflow-hidden md:rounded-[20px] md:shadow-[0_24px_64px_rgba(17,20,24,0.24)]"
      >
        <header class="flex items-center gap-1 px-2 pb-1 pt-2">
          <UiIconButton aria-label="ปิด" class="text-fg" @click="close">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </UiIconButton>
          <h1 class="m-0 flex-1 text-[17px] font-bold">ไปที่</h1>
        </header>
        <GotoGoToPicker
          class="min-h-0 flex-1"
          :current-surah-id="currentSurahId"
          :current-page="currentPage"
          :mode="mode"
          @navigate="(p) => { $emit('navigate', p); close(); }"
        />
      </div>
    </div>
  </Teleport>
</template>
