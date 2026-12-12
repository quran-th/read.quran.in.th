export default defineNuxtPlugin((nuxtApp) => {
  // iOS Safari applies :active (the pressed state on buttons and tabs) only when a touchstart listener exists
  document.addEventListener("touchstart", () => {}, { passive: true });

  // The main tabs and the overlays opened from them load their code on first tap; fetched while the reader is idle,
  // that tap shows its page or sheet without waiting on the network
  nuxtApp.hooks.hookOnce("app:suspense:resolve", () => {
    const idle = (fn: () => void) =>
      "requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 2000);
    idle(() => {
      preloadRouteComponents("/topics");
      preloadRouteComponents("/search");
      Promise.allSettled([
        import("~/components/topics/TopicIndex.vue"),
        import("~/components/library/LibraryDrawer.vue"),
        import("~/components/search/SearchOverlay.vue"),
        import("~/components/settings/ReaderSettingsModal.vue"),
        import("~/components/reading/ShareAyahSheet.vue"),
        import("~/components/reading/AyahBookmarkSheet.vue"),
        import("~/components/goto/GoToSheet.vue"),
      ]);
    });
  });
});
