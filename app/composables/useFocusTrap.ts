const FOCUSABLE = [
  'a[href]:not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/** Keeps Tab inside `container` while `active`, focuses the container on open and returns focus to the opener on close */
export function useFocusTrap(container: Ref<HTMLElement | null>, active: Ref<boolean>, initialFocus?: Ref<HTMLElement | null>) {
  let opener: HTMLElement | null = null;
  let openedByKeyboard = false;

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== "Tab" || !container.value) return;
    const items = [...container.value.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const current = document.activeElement;
    // A dialog opened from inside this one (e.g. a report modal) owns Tab until it closes
    const inner = current?.closest('[aria-modal="true"]');
    if (inner && inner !== container.value) return;
    if (current === container.value || !container.value.contains(current)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && current === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // Focus set from script can draw the keyboard ring on a button that was tapped; show it only to keyboard users
  function returnFocus() {
    const target = opener;
    if (!target) return;
    if (!openedByKeyboard) {
      target.style.outline = "none";
      target.addEventListener("blur", () => target.style.removeProperty("outline"), { once: true });
    }
    target.focus();
  }

  function release() {
    document.removeEventListener("keydown", onKeydown);
    // Focus already moved on (e.g. into the page the dialog navigated to) stays where it is
    const current = document.activeElement;
    if (!current || current === document.body || container.value?.contains(current)) returnFocus();
    opener = null;
  }

  async function engage() {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openedByKeyboard = opener?.matches(":focus-visible") ?? false;
    document.addEventListener("keydown", onKeydown);
    await nextTick();
    if (initialFocus?.value) {
      initialFocus.value.focus({ preventScroll: true });
      return;
    }
    // Focus the panel, not its first button: a button focused from script gets the keyboard ring on every
    // open (the close button looked pre-selected). Screen readers still announce the dialog, and Tab
    // continues to its first control
    const panel = container.value;
    if (!panel) return;
    if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
    panel.classList.add("outline-none");
    panel.focus({ preventScroll: true });
  }

  watch(active, (on) => {
    if (!import.meta.client) return;
    if (on) engage();
    else release();
  });

  // A dialog mounted already open (v-if + lazy component) never sees `active` change
  onMounted(() => {
    if (active.value) engage();
  });

  onBeforeUnmount(() => {
    if (import.meta.client) document.removeEventListener("keydown", onKeydown);
  });
}
