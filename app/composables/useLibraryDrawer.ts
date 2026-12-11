export type LibraryTab = "bookmarks" | "recent" | "memorise";

/** คลังของฉัน over the current page: a right drawer from tablet up, a bottom sheet on phones */
export function useLibraryDrawer() {
  const open = useState("library-drawer:open", () => false);
  const tab = useState<LibraryTab>("library-drawer:tab", () => "bookmarks");
  const route = useRoute();

  /** For /library links: modified and middle clicks still open the page; on /library itself the link does nothing */
  function openLibrary(e?: MouseEvent, initialTab: LibraryTab = "bookmarks") {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;
    e?.preventDefault();
    if (route.path === "/library") return;
    tab.value = initialTab;
    open.value = true;
  }

  return { open, tab, openLibrary, close: () => (open.value = false) };
}
