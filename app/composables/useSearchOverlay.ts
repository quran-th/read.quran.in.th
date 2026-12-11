export const SEARCH_OVERLAY_INPUT_ID = "search-overlay-q";

// The control that opened the overlay; the keyboard proxy below would otherwise be taken for it
let returnTo: HTMLElement | null = null;

/**
 * The search overlay opens over the current page with the /search empty state; the first real search
 * moves to /search?q=… and the page takes the text, caret and focus over from the overlay input
 */
export function useSearchOverlay() {
  const open = useState("search-overlay:open", () => false);
  // Typed text, kept outside the overlay so /search can pick up keystrokes made while it was loading
  const draft = useState("search-overlay:draft", () => "");
  const handingOff = useState("search-overlay:handoff", () => false);
  const route = useRoute();

  function show() {
    if (route.path === "/search") {
      document.getElementById("q")?.focus();
      return;
    }
    draft.value = "";
    handingOff.value = false;
    returnTo = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    holdKeyboard();
    open.value = true;
  }

  /** For entry links: a modified or middle click still opens /search the normal way */
  function openSearch(e?: MouseEvent) {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;
    e?.preventDefault();
    show();
  }

  async function start(q: string) {
    const term = q.trim();
    if (!term || handingOff.value) return;
    draft.value = q;
    handingOff.value = true;
    try {
      const failure = await navigateTo({ path: "/search", query: { q: term } });
      if (failure instanceof Error) handingOff.value = false;
    } catch {
      handingOff.value = false;
    }
  }

  function close() {
    if (!open.value) return;
    open.value = false;
    if (handingOff.value) return;
    const target = returnTo;
    nextTick(() => target?.focus({ preventScroll: true }));
  }

  return { open, draft, handingOff, show, openSearch, start, close };
}

// iOS only raises the keyboard for a focus() made inside the tap; the overlay input mounts later, so a
// throwaway input takes focus now and hands it over (focus moving between inputs keeps the keyboard up)
function holdKeyboard() {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  const proxy = document.createElement("input");
  proxy.setAttribute("aria-hidden", "true");
  proxy.tabIndex = -1;
  proxy.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;pointer-events:none";
  document.body.appendChild(proxy);
  proxy.focus({ preventScroll: true });
  const drop = () => proxy.remove();
  proxy.addEventListener("blur", drop, { once: true });
  setTimeout(drop, 2000);
}
