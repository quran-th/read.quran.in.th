/**
 * The bottom stack: from the viewport bottom up, the bottom nav (browse pages, phone), the player bar, then at
 * most one transient card. Each layer publishes how far up it reaches so nothing overlaps and pages can pad
 * their content clear of it.
 */
export type BottomCard = "update" | "translation-issue" | "thai-promo" | "install";

// Highest first: a lower card waits until every higher one is gone
const PRIORITY: BottomCard[] = ["update", "translation-issue", "thai-promo", "install"];
const GAP = 8;

export function useBottomStack() {
  /** Height of the bottom nav; 0 where there is none or it hides for typing */
  const navClearance = useState("nav-clearance", () => 0);
  /** Viewport bottom to the player bar's top (nav included); 0 while no bar shows */
  const playerClearance = useState("player-bar-clearance", () => 0);
  /** Height of the transient card on screen, 0 when none */
  const cardHeight = useState("bottom-card-height", () => 0);

  /** Where a card above the stack starts, from the viewport bottom */
  const base = computed(() => playerClearance.value || navClearance.value);
  /** How far up the whole stack reaches, for page padding */
  const total = computed(() => base.value + (cardHeight.value ? cardHeight.value + GAP : 0));

  return { navClearance, playerClearance, cardHeight, base, total, gap: GAP };
}

/**
 * Claims the card slot while `wants` holds. Returns whether this card is the one to show; `el` (when given)
 * is measured into the stack while it shows.
 */
export function useBottomCard(card: BottomCard, wants: () => boolean, el?: Ref<HTMLElement | null>) {
  const wanting = useState<BottomCard[]>("bottom-card-wanting", () => []);
  const { cardHeight } = useBottomStack();

  function setWanting(on: boolean) {
    const has = wanting.value.includes(card);
    if (on && !has) wanting.value = [...wanting.value, card];
    else if (!on && has) wanting.value = wanting.value.filter((c) => c !== card);
  }

  watch(wants, setWanting, { immediate: true });

  const shown = computed(() => wants() && PRIORITY.find((c) => wanting.value.includes(c)) === card);

  if (el && import.meta.client) {
    let observer: ResizeObserver | null = null;
    watch(
      [el, shown],
      ([node, on]) => {
        observer?.disconnect();
        observer = null;
        if (!node || !on) return;
        observer = new ResizeObserver(() => {
          cardHeight.value = node.offsetHeight;
        });
        observer.observe(node);
      },
      { flush: "post" },
    );
    watch(shown, (on) => {
      if (!on && cardHeight.value) cardHeight.value = 0;
    });
    onBeforeUnmount(() => {
      observer?.disconnect();
      if (shown.value) cardHeight.value = 0;
    });
  }

  onBeforeUnmount(() => setWanting(false));

  return shown;
}
