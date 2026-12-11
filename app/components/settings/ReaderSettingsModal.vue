<script setup lang="ts">
import { nextTick, ref, toRef, watch } from "vue";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";

const props = defineProps<{
  visible: boolean;
  /** The Mushaf page always renders in King Fahd V2, so the chosen font shows only elsewhere */
  mushafFontLocked?: boolean;
  /** Offers to replay the reader's first-visit tour */
  tourReplay?: boolean;
  /** Shows the row that hands over to the player settings sheet */
  playerSettings?: boolean;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  "replay-tour": [];
  "open-player-settings": [];
}>();

const panel = ref<HTMLElement | null>(null);
// Remounts the body on each open so it always starts at the main view
const openCount = ref(0);

function close() {
  emit("update:visible", false);
}

/** Glides the panel from its old size to the new view's size, instead of snapping */
async function animateResize() {
  const el = panel.value;
  if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = el.getBoundingClientRect();
  await nextTick();
  const to = el.getBoundingClientRect();
  if (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1) return;
  el.animate(
    [
      { width: `${from.width}px`, height: `${from.height}px` },
      { width: `${to.width}px`, height: `${to.height}px` },
    ],
    { duration: 280, easing: "cubic-bezier(0.32, 0.72, 0.2, 1)" },
  );
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") close();
}

const readerSettings = useReaderSettingsStore();

useScrollLock(toRef(props, "visible"));
// The modal mounts already visible on first open, so the trap starts after mount to see the opener's focus
const trapActive = ref(false);
onMounted(() => { trapActive.value = props.visible; });
watch(() => props.visible, (v) => { trapActive.value = v; });
useFocusTrap(panel, trapActive);

watch(
  () => props.visible,
  async (isVisible) => {
    if (!import.meta.client || !isVisible) return;
    openCount.value++;
    readerSettings.fetchTranslationSources();
    await nextTick();
    panel.value?.focus({ preventScroll: true });
  },
  { immediate: true },
);
</script>

<template>
  <Teleport to="body">
    <Transition name="modal" appear>
      <div
        v-if="visible"
        class="fixed inset-0 z-[100] flex items-end justify-center md:items-center"
        @keydown="onKeydown"
      >
        <div class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-label="ตั้งค่าการอ่าน"
          tabindex="-1"
          class="modal-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-canvas outline-none md:max-h-[min(760px,85dvh)] md:max-w-[480px] md:rounded-2xl lg:max-h-[85dvh] lg:max-w-[920px] lg:has-[[data-view=source]]:max-w-[560px]"
        >
          <div class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden="true" />
          <SettingsReaderSettingsBody
            :key="openCount"
            :mushaf-font-locked="mushafFontLocked"
            :tour-replay="tourReplay"
            :player-settings="playerSettings"
            @close="close"
            @replay-tour="emit('replay-tour')"
            @open-player-settings="emit('open-player-settings')"
            @view-change="animateResize"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-active .modal-panel,
.modal-leave-active .modal-panel {
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .modal-panel,
.modal-leave-to .modal-panel {
  transform: translateY(100%);
}
@media (min-width: 768px) {
  .modal-enter-from .modal-panel,
  .modal-leave-to .modal-panel {
    transform: scale(0.97) translateY(8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active,
  .modal-enter-active .modal-panel,
  .modal-leave-active .modal-panel {
    transition: none;
  }
}
</style>
