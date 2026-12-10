// One observer for every block on the page: a clamped paragraph overflows or not
// depending on its width and the reader's Thai text size, both of which resize it
const overflowChecks = new WeakMap<Element, () => void>();
let overflowObserver: ResizeObserver | null = null;

export function observeOverflow(el: Element, check: () => void): () => void {
  overflowObserver ??= new ResizeObserver((entries) => {
    for (const entry of entries) overflowChecks.get(entry.target)?.();
  });
  overflowChecks.set(el, check);
  overflowObserver.observe(el);
  return () => {
    overflowObserver?.unobserve(el);
    overflowChecks.delete(el);
  };
}
