import type { LibraryTab } from "~/composables/useLibraryDrawer";

const TABS: LibraryTab[] = ["bookmarks", "recent", "memorise"];

// คลังของฉัน is a drawer over the current page, not a page of its own. Any in-app link to /library opens the
// drawer in place; a direct visit (old links, a reload, sign-in returning here) lands on home with it open
export default defineNuxtRouteMiddleware((to, from) => {
  if (to.path !== "/library") return;
  const tab = TABS.find((t) => t === to.query.tab) ?? "bookmarks";
  // The drawer lives in the default layout; pages without it (the /about landing) go to home instead
  const inApp = import.meta.client && from.matched.length > 0 && from.path !== "/library" && from.meta.layout !== false;
  if (inApp) {
    const drawer = useLibraryDrawer();
    drawer.tab.value = tab;
    drawer.open.value = true;
    return abortNavigation();
  }
  return navigateTo({ path: "/", query: { library: tab } }, { replace: true, redirectCode: 302 });
});
