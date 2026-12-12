<script setup lang="ts">
import { useAccountStore } from "~/stores/accountStore";

const { open, tab, close } = useLibraryDrawer();
const account = useAccountStore();
const route = useRoute();

// Picked per open: phones get the bottom sheet, tablets and desktops the right drawer
const phone = ref(false);
const sheetOpen = computed({
  get: () => open.value && phone.value,
  set: (value) => {
    if (!value) close();
  },
});
const drawerOpen = computed(() => open.value && !phone.value);

watch(open, (value) => {
  if (value) phone.value = window.matchMedia("(max-width: 767px)").matches;
}, { immediate: true });

watch(() => route.fullPath, close);

const panel = ref<HTMLElement | null>(null);
useScrollLock(drawerOpen);
useFocusTrap(panel, drawerOpen);

const subtitle = computed(() => (account.signedIn ? "ซิงก์กับบัญชีแล้ว เปิดเครื่องไหนก็เจอรายการเดียวกัน" : "รายการเก็บไว้ในเครื่องนี้ เข้าสู่ระบบเพื่อเปิดดูได้ทุกเครื่อง"));
</script>

<template>
  <Teleport to="body">
    <Transition name="library-drawer">
      <div v-if="drawerOpen" class="fixed inset-0 z-[100] font-sans" @keydown.esc="close">
        <div class="library-drawer-scrim absolute inset-0 bg-night/40 dark:bg-black/50" aria-hidden="true" @click="close" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-drawer-title"
          class="library-drawer-panel absolute inset-y-0 right-0 flex w-[min(440px,100vw)] flex-col rounded-l-[20px] bg-canvas text-fg dark:bg-surface-2 dark:**:[.bg-surface]:bg-raised shadow-[-12px_0_40px_rgba(17,20,24,0.16)]"
        >
          <div class="flex shrink-0 items-start gap-3 pt-5 pr-3 pl-5">
            <div class="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
              <h2 id="library-drawer-title" class="text-[19px] font-bold">คลังของฉัน</h2>
              <span class="text-xs leading-relaxed text-fg-muted">{{ subtitle }}</span>
            </div>
            <UiIconButton aria-label="ปิด" class="text-fg" @click="close">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </UiIconButton>
          </div>
          <LibraryContent :initial-tab="tab" @navigate="close" />
        </div>
      </div>
    </Transition>
  </Teleport>

  <UiSheet v-model:open="sheetOpen" title="คลังของฉัน">
    <template #header>
      <div class="flex items-start gap-3">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
          <h2 class="text-[17px] font-bold text-fg">คลังของฉัน</h2>
          <span class="text-xs leading-relaxed text-fg-muted">{{ subtitle }}</span>
        </div>
        <UiIconButton aria-label="ปิด" class="-mr-2.5 text-fg" @click="close">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </UiIconButton>
      </div>
    </template>
    <LibraryContent :initial-tab="tab" class="-mx-5" @navigate="close" />
  </UiSheet>
</template>

<style scoped>
.library-drawer-enter-active,
.library-drawer-leave-active {
  transition: opacity 0.2s ease;
}
.library-drawer-enter-active .library-drawer-panel,
.library-drawer-leave-active .library-drawer-panel {
  transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
}
.library-drawer-enter-from,
.library-drawer-leave-to {
  opacity: 0;
}
.library-drawer-enter-from .library-drawer-panel,
.library-drawer-leave-to .library-drawer-panel {
  transform: translateX(100%);
}
@media (prefers-reduced-motion: reduce) {
  .library-drawer-enter-active .library-drawer-panel,
  .library-drawer-leave-active .library-drawer-panel {
    transition: none;
  }
}
</style>
