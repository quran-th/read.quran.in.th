<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

/** `dark`: the player's settings sheet (ink panel, close button in the header); `noHeader`: the content draws its own */
defineProps<{ title: string; dark?: boolean; noHeader?: boolean }>();

const panel = ref<HTMLElement | null>(null);

function close() {
  open.value = false;
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") close();
}

useScrollLock(open);
useFocusTrap(panel, open);
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="fixed inset-x-0 top-(--visible-top,0px) bottom-(--keyboard,0px) z-[100] flex items-end justify-center" @keydown="onKeydown">
        <div class="sheet-backdrop fixed inset-0 bg-night/40 dark:bg-black/50" aria-hidden="true" @click="close" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          class="scrollbar-dot scrollbar-ui sheet-panel relative max-h-[min(85dvh,100%)] w-full max-w-[560px] overflow-y-auto pt-2"
          :class="dark
            ? 'rounded-t-[18px] bg-night px-4 pb-[max(8px,calc(env(safe-area-inset-bottom)_-_var(--keyboard,0px)))] text-white'
            : 'rounded-t-[20px] bg-canvas dark:bg-surface-2 dark:**:[.bg-surface]:bg-raised px-5 pb-[max(20px,env(safe-area-inset-bottom))]'"
        >
          <div
            class="mx-auto rounded-full"
            :class="dark ? 'mb-1 h-1 w-9 bg-white/25' : 'mb-3 h-1 w-10 bg-line'"
            aria-hidden="true"
          />
          <slot v-if="!noHeader" name="header" :close="close">
            <div v-if="dark" class="flex min-h-11 items-center">
              <h2 class="flex-1 text-base font-bold">{{ title }}</h2>
              <button
                type="button"
                aria-label="ปิด"
                class="-mr-2.5 flex size-11 items-center justify-center text-on-dark-muted focus-visible:outline-2 focus-visible:outline-neon"
                @click="close"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <h2 v-else class="mb-3 text-base font-bold text-fg">{{ title }}</h2>
          </slot>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.2s ease;
}
.sheet-enter-active .sheet-panel,
.sheet-leave-active .sheet-panel {
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}
.sheet-enter-from .sheet-panel,
.sheet-leave-to .sheet-panel {
  transform: translateY(100%);
}
@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active,
  .sheet-leave-active,
  .sheet-enter-active .sheet-panel,
  .sheet-leave-active .sheet-panel {
    transition: none;
  }
}
</style>
