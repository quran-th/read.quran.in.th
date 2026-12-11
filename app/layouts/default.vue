<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";

const route = useRoute();
const bottomNav = computed(() => route.meta.bottomNav === true);
const readerHeader = computed(() => route.meta.readerHeader === true);

// The nav's real height (0 on tablets and while it hides for typing) lifts the mini player and the cards above it
const { navClearance, total } = useBottomStack();
const navRef = ref<ComponentPublicInstance | null>(null);
let navObserver: ResizeObserver | null = null;
watch(
  () => navRef.value?.$el as HTMLElement | undefined,
  (el) => {
    navObserver?.disconnect();
    navObserver = null;
    if (!el || !import.meta.client) {
      navClearance.value = 0;
      return;
    }
    navObserver = new ResizeObserver(() => {
      navClearance.value = el.offsetHeight;
    });
    navObserver.observe(el);
  },
  { flush: "post" },
);
onBeforeUnmount(() => {
  navObserver?.disconnect();
  navClearance.value = 0;
});

// Classes are the server-rendered defaults; once measured, the inline values take over
const rootStyle = computed(() =>
  bottomNav.value && navRef.value
    ? { "--reader-nav": navClearance.value ? `${navClearance.value}px` : "env(safe-area-inset-bottom)" }
    : undefined,
);
const searchOverlay = useSearchOverlay();
// Mounted on first open so the overlay adds nothing to the server render or the first load
const searchMounted = ref(false);
watch(searchOverlay.open, (open) => {
  if (open) searchMounted.value = true;
});

const libraryDrawer = useLibraryDrawer();
const libraryMounted = ref(false);
watch(libraryDrawer.open, (open) => {
  if (open) libraryMounted.value = true;
});

function onShortcut(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  const typing = target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
  const palette = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
  if (!palette && (e.key !== "/" || typing || e.metaKey || e.ctrlKey || e.altKey)) return;
  // Another dialog already owns the keyboard
  if (document.querySelector('[aria-modal="true"]')) return;
  e.preventDefault();
  searchOverlay.show();
}
onMounted(() => {
  document.addEventListener("keydown", onShortcut);
  // Set by the /library redirect (middleware/library.global.ts): open the drawer, then drop the query
  const tab = route.query.library;
  if (tab === "bookmarks" || tab === "recent" || tab === "memorise") {
    libraryDrawer.tab.value = tab;
    libraryDrawer.open.value = true;
    const { library: _, ...rest } = route.query;
    navigateTo({ path: route.path, query: rest, hash: route.hash }, { replace: true });
  }
});
onBeforeUnmount(() => document.removeEventListener("keydown", onShortcut));

const mainStyle = computed(() => (bottomNav.value && total.value ? { paddingBottom: `${total.value + 16}px` } : undefined));
</script>

<template>
  <div
    class="min-h-screen font-sans"
    :class="[
      bottomNav || readerHeader ? 'bg-canvas text-fg' : 'bg-slate-50 text-slate-900 dark:bg-canvas dark:text-fg',
      bottomNav && 'max-md:[--reader-nav:calc(76px_+_env(safe-area-inset-bottom))] md:[--reader-nav:env(safe-area-inset-bottom)]',
    ]"
    :style="rootStyle"
  >
    <AppHeader v-if="!readerHeader" :class="{ 'max-md:hidden': bottomNav }" />
    <main
      :class="bottomNav && 'pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-0'"
      :style="mainStyle"
    >
      <slot />
    </main>
    <NavBottomNav v-if="bottomNav" ref="navRef" />
    <ClientOnly>
      <ReadingRecitationPlayerBar v-if="bottomNav" variant="mini" />
      <PwaInstallModal />
      <LazySearchOverlay v-if="searchMounted" />
      <LazyLibraryDrawer v-if="libraryMounted" />
    </ClientOnly>
  </div>
</template>
