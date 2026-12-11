<script setup lang="ts">
import { TABLET_QUERY } from "~/utils/panelWidth";

/** `S:A` of the ayah being studied, or null */
const props = defineProps<{ studyKey: string | null }>();
const emit = defineEmits<{ close: [] }>();

defineSlots<{ default?: (props: { surah: number; ayah: number }) => unknown }>();

const studyMode = useRuntimeConfig().public.studyMode === true;
const isDev = import.meta.dev;

// Phones study in a bottom sheet instead; known only on the client, and the panel never opens before mount
const fitsPanel = ref(false);
let tabletQuery: MediaQueryList | null = null;
function onQueryChange(e: MediaQueryListEvent) {
  fitsPanel.value = e.matches;
}
onMounted(() => {
  if (!studyMode) return;
  tabletQuery = window.matchMedia(TABLET_QUERY);
  fitsPanel.value = tabletQuery.matches;
  tabletQuery.addEventListener("change", onQueryChange);
});

const open = computed(() => studyMode && fitsPanel.value && !!props.studyKey);
const target = computed(() => {
  const [surah, ayah] = (props.studyKey ?? "").split(":").map(Number);
  return { surah: surah ?? 0, ayah: ayah ?? 0 };
});

// The recitation bar (and any card above it) floats bottom-centre: the panel ends above it instead of sitting under it
const { total: stackTop } = useBottomStack();
const clearance = computed(() => (stackTop.value ? stackTop.value + 8 : 0));

const panel = ref<HTMLElement | null>(null);
const grip = ref<HTMLElement | null>(null);
const heading = ref<HTMLElement | null>(null);
const { bounds, width, dragging, gripEvents } = useResizablePanel(panel, grip, open);
// Set outside the style binding: a re-render mid-drag (the grip's colour flips) must not overwrite the width
// the drag paints straight onto the panel each frame
watch(
  [panel, width],
  ([el, w]) => el?.style.setProperty("--study-w", `${w}px`),
  { flush: "post", immediate: true },
);

// Focus moves into the panel on open and back to the ayah's ศึกษา button on close
let opener: HTMLElement | null = null;
watch(
  () => props.studyKey,
  async (key, previous) => {
    if (!open.value) return;
    if (!previous && document.activeElement instanceof HTMLElement) opener = document.activeElement;
    await nextTick();
    heading.value?.focus({ preventScroll: true });
    if (key !== previous) panel.value?.querySelector("[data-study-scroll]")?.scrollTo({ top: 0 });
  },
  { flush: "post" },
);

function close() {
  emit("close");
  const back = opener;
  opener = null;
  if (back?.isConnected) back.focus({ preventScroll: true });
}

// Escape belongs to an open sheet or dialog first
function onDocumentKeydown(e: KeyboardEvent) {
  if (e.key !== "Escape" || e.defaultPrevented || !open.value) return;
  if (document.querySelector('[aria-modal="true"]')) return;
  close();
}
watch(open, (on) => {
  if (on) document.addEventListener("keydown", onDocumentKeydown);
  else document.removeEventListener("keydown", onDocumentKeydown);
});
onBeforeUnmount(() => {
  tabletQuery?.removeEventListener("change", onQueryChange);
  if (import.meta.client) document.removeEventListener("keydown", onDocumentKeydown);
});
</script>

<template>
  <aside
    v-if="open"
    ref="panel"
    :aria-label="`แผงศึกษาอายะห์ ${studyKey}`"
    class="w-[var(--study-w)] shrink-0 border-l border-hairline bg-surface-panel"
    :class="bounds.overlay
      ? 'fixed top-16 right-0 z-40 shadow-[-12px_0_32px_rgba(17,20,24,0.12)]'
      : 'sticky top-16 self-start'"
    :style="bounds.overlay ? { bottom: `${clearance}px` } : { height: `calc(100dvh - 4rem - ${clearance}px)` }"
  >
    <div
      ref="grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="ปรับความกว้างแผงศึกษา"
      :aria-valuenow="width"
      :aria-valuemin="bounds.min"
      :aria-valuemax="bounds.max"
      tabindex="0"
      title="ลากเพื่อปรับความกว้าง · ดับเบิลคลิกเพื่อคืนค่าเดิม"
      class="group absolute inset-y-0 -left-2 z-10 flex w-4 cursor-col-resize touch-none items-center justify-center outline-none"
      v-on="gripEvents"
    >
      <span
        class="h-11 w-1 rounded-full transition-colors group-hover:bg-accent group-focus-visible:bg-accent"
        :class="dragging ? 'bg-accent' : 'bg-line'"
        aria-hidden="true"
      />
    </div>

    <div class="flex h-full flex-col">
      <div class="flex shrink-0 items-center gap-2 px-5 pt-4 pb-2">
        <h2 ref="heading" tabindex="-1" class="flex-1 text-[17px] font-bold text-fg outline-none">
          ศึกษา · อายะห์ {{ studyKey }}
        </h2>
        <UiIconButton aria-label="ปิดแผงศึกษา" class="-mr-2 shrink-0" @click="close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </UiIconButton>
      </div>
      <div class="min-h-0 flex-1">
        <slot :surah="target.surah" :ayah="target.ayah">
          <p v-if="isDev" class="mx-5 rounded-[14px] bg-surface p-4 text-sm text-fg-muted">
            เนื้อหาการศึกษาของอายะห์ {{ studyKey }} จะแสดงที่นี่
          </p>
        </slot>
      </div>
    </div>
  </aside>
</template>
