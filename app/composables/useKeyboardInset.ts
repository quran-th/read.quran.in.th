// Shorter than any on-screen keyboard; a browser toolbar sliding in or out stays under it
const MIN_KEYBOARD_PX = 120;

/**
 * iOS lays its keyboard over the page without resizing it, so a bottom sheet keeps its lower half out of reach.
 * While the caller is mounted and a keyboard is up, <html> carries what is left to see: --keyboard (covered at the
 * bottom), --visible-top and --visible-h. Unset otherwise, so styles fall back to the whole screen.
 */
export function useKeyboardInset() {
  const VARS = ["--keyboard", "--visible-top", "--visible-h"] as const;

  function clear() {
    for (const name of VARS) document.documentElement.style.removeProperty(name);
  }

  function update() {
    const view = window.visualViewport;
    // Pinch zoom shrinks the visual viewport too
    if (!view || view.scale > 1.01 || window.innerHeight - view.height < MIN_KEYBOARD_PX) return clear();
    const values = [window.innerHeight - view.height - view.offsetTop, view.offsetTop, view.height];
    VARS.forEach((name, i) => document.documentElement.style.setProperty(name, `${Math.max(0, Math.round(values[i]!))}px`));
  }

  onMounted(() => {
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    update();
  });
  onBeforeUnmount(() => {
    window.visualViewport?.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("scroll", update);
    clear();
  });
}
