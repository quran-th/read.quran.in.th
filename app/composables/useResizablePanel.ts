import {
  DESK_QUERY,
  STUDY_PANEL_LAYOUTS,
  STUDY_WIDTH_KEY_PREFIX,
  WIDE_QUERY,
  clampWidth,
  layoutFor,
  panelBounds,
  parseStoredWidth,
  type PanelLayout,
} from "~/utils/panelWidth";

const KEY_STEP = 16;

function readStored(layout: PanelLayout): number | null {
  try {
    return parseStoredWidth(window.localStorage.getItem(STUDY_WIDTH_KEY_PREFIX + layout), layout);
  } catch {
    return null;
  }
}

function store(layout: PanelLayout, width: number) {
  try {
    window.localStorage.setItem(STUDY_WIDTH_KEY_PREFIX + layout, String(width));
  } catch {
    // Private mode or blocked storage: the width just isn't remembered
  }
}

/**
 * Width of the study panel: per-layout default and range, saved per layout, clamped so the reading
 * column keeps its minimum. While dragging, the width is written straight to `--study-w` on `panel`
 * once per frame and only committed to the ref (and storage) on release, so nothing re-renders mid-drag.
 */
export function useResizablePanel(panel: Ref<HTMLElement | null>, grip: Ref<HTMLElement | null>, active: Ref<boolean>) {
  const layout = ref<PanelLayout>("lg");
  const bounds = ref({ min: 400, max: 720, overlay: false });
  const width = ref(STUDY_PANEL_LAYOUTS.lg.initial);
  const dragging = ref(false);
  // What the reader chose; the shown width can be smaller while the window is too narrow for it
  let preferred = width.value;
  // Each layout keeps its own saved width; re-read whenever the layout changes or the panel reopens
  let loadedLayout: PanelLayout | null = null;

  function measure() {
    const next = layoutFor(window.matchMedia(WIDE_QUERY).matches, window.matchMedia(DESK_QUERY).matches);
    if (next !== loadedLayout) preferred = readStored(next) ?? STUDY_PANEL_LAYOUTS[next].initial;
    loadedLayout = next;
    layout.value = next;
    bounds.value = panelBounds(next, window.innerWidth);
    width.value = clampWidth(preferred, bounds.value.min, bounds.value.max);
  }

  function commit(next: number) {
    const clamped = clampWidth(next, bounds.value.min, bounds.value.max);
    preferred = clamped;
    width.value = clamped;
    store(layout.value, clamped);
  }

  let resizeRaf = 0;
  function onWindowResize() {
    if (!resizeRaf) {
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        measure();
      });
    }
  }

  // Pre-flush: the first render of the panel already has its width, so opening never jumps
  watch(
    active,
    (on) => {
      if (!import.meta.client) return;
      if (on) {
        loadedLayout = null;
        measure();
        window.addEventListener("resize", onWindowResize);
      } else {
        window.removeEventListener("resize", onWindowResize);
      }
    },
    { immediate: true },
  );

  let startX = 0;
  let startWidth = 0;
  let pending = 0;
  let dragRaf = 0;

  function paint() {
    dragRaf = 0;
    panel.value?.style.setProperty("--study-w", `${pending}px`);
    grip.value?.setAttribute("aria-valuenow", String(pending));
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    // preventDefault stops the text selection but also the focus a press would give; arrows should work next
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startWidth = width.value;
    pending = width.value;
    dragging.value = true;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragging.value) return;
    // The panel sits on the right: moving the pointer left makes it wider
    pending = clampWidth(startWidth + startX - e.clientX, bounds.value.min, bounds.value.max);
    if (!dragRaf) dragRaf = requestAnimationFrame(paint);
  }

  function onPointerUp() {
    if (!dragging.value) return;
    dragging.value = false;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
    if (dragRaf) cancelAnimationFrame(dragRaf);
    paint();
    if (pending !== startWidth) commit(pending);
  }

  function onKeydown(e: KeyboardEvent) {
    const { min, max } = bounds.value;
    const steps: Record<string, number> = {
      ArrowLeft: width.value + KEY_STEP,
      ArrowRight: width.value - KEY_STEP,
      Home: min,
      End: max,
    };
    const next = steps[e.key];
    if (next === undefined) return;
    e.preventDefault();
    commit(next);
  }

  function reset() {
    commit(STUDY_PANEL_LAYOUTS[layout.value].initial);
  }

  onBeforeUnmount(() => {
    if (!import.meta.client) return;
    window.removeEventListener("resize", onWindowResize);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    if (dragRaf) cancelAnimationFrame(dragRaf);
    if (dragging.value) {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }
  });

  return {
    layout,
    bounds,
    width,
    dragging,
    gripEvents: {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerUp,
      keydown: onKeydown,
      dblclick: reset,
    },
  };
}
