// Covering this many screens within the window, or one very hard flick, means looking for somewhere further away;
// reading moves the page a little at a time and stays under both
const SCREENS = 2.2;
// A tall screen must not ask for a longer swipe than a thumb makes
const MAX_TRAVEL_PX = 1700;
const WINDOW_MS = 900;
const FLICK_PX_PER_MS = 4.5;
// A longer gap between scroll events means the last swipe has run out
const IDLE_MS = 200;

/** Calls `onTravel` for every scroll event while the reader is swiping fast through the page, as opposed to reading it */
export function useTravelScroll(onTravel: () => void) {
  let trail: { at: number; y: number }[] = [];
  let touching = false;
  // Only the reader's own swipes and wheel turns count: recitation and jumps scroll the page too
  let swiped = false;
  let lastScrollAt = 0;

  function onMove() {
    touching = true;
    swiped = true;
  }
  function onWheel() {
    swiped = true;
    lastScrollAt = performance.now();
  }
  function onLift() {
    touching = false;
    lastScrollAt = performance.now();
  }

  function onScroll() {
    const at = performance.now();
    if (!touching && at - lastScrollAt > IDLE_MS) swiped = false;
    lastScrollAt = at;
    if (!swiped) {
      trail = [];
      return;
    }
    const y = window.scrollY;
    const [before, last] = trail.slice(-2);
    if (before && last && (y - last.y) * (last.y - before.y) < 0) trail = [last];
    trail.push({ at, y });
    trail = trail.filter((p) => at - p.at < WINDOW_MS);
    const recent = trail.find((p) => at - p.at < 140)!;
    const flicked = at - recent.at > 50 && Math.abs(y - recent.y) / (at - recent.at) > FLICK_PX_PER_MS;
    if (flicked || Math.abs(y - trail[0]!.y) > Math.min(SCREENS * window.innerHeight, MAX_TRAVEL_PX)) onTravel();
  }

  const passive = { passive: true } as const;
  onMounted(() => {
    window.addEventListener("touchmove", onMove, passive);
    window.addEventListener("wheel", onWheel, passive);
    window.addEventListener("touchend", onLift, passive);
    window.addEventListener("touchcancel", onLift, passive);
    window.addEventListener("scroll", onScroll, passive);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchend", onLift);
    window.removeEventListener("touchcancel", onLift);
    window.removeEventListener("scroll", onScroll);
  });
}
