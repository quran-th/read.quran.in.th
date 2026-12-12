<script setup lang="ts">
const route = useRoute();
const library = useLibraryDrawer();

const items = [
  { to: "/", label: "อ่าน", match: (p: string) => p === "/" },
  { to: "/search", label: "ค้นหา", match: (p: string) => p.startsWith("/search") },
  { to: "/topics", label: "หัวข้อเนื้อหา", match: (p: string) => p.startsWith("/topics") },
  { to: "/library", label: "คลังของฉัน", match: (p: string) => p.startsWith("/library") },
];

const editing = ref(false);

function isTextField(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLInputElement && !["button", "checkbox", "radio", "submit", "range"].includes(el.type);
}

function onFocusIn(e: FocusEvent) {
  editing.value = isTextField(e.target);
}
function onFocusOut(e: FocusEvent) {
  if (!isTextField(e.relatedTarget)) editing.value = false;
}

onMounted(() => {
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);
});
onBeforeUnmount(() => {
  document.removeEventListener("focusin", onFocusIn);
  document.removeEventListener("focusout", onFocusOut);
});

// The tapped tab lights up at once; the route catches up once the next page has rendered
const pendingTo = ref<string | null>(null);
watch(() => route.path, () => (pendingTo.value = null));
const removeAfterEach = useRouter().afterEach((_to, _from, failure) => {
  if (failure) pendingTo.value = null;
});
onBeforeUnmount(removeAfterEach);

// While the library sheet is open its tab reads as the current one
function isActive(item: (typeof items)[number]) {
  if (library.open.value) return item.to === "/library";
  if (pendingTo.value) return item.to === pendingTo.value;
  return item.match(route.path);
}

function onTap(e: MouseEvent, item: (typeof items)[number], navigate: (e?: MouseEvent) => unknown) {
  if (item.to === "/library" && !item.match(route.path)) return library.openLibrary(e);
  if (!item.match(route.path)) {
    pendingTo.value = item.to;
    return navigate(e);
  }
  e.preventDefault();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}
</script>

<template>
  <nav
    v-show="!editing"
    aria-label="เมนูหลัก"
    class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-canvas px-2 pb-[max(12px,env(safe-area-inset-bottom))] pt-1.5 md:hidden"
  >
    <NuxtLink v-for="item in items" :key="item.to" v-slot="{ href, navigate }" :to="item.to" custom>
      <a
        :href="href"
        :aria-current="item.match(route.path) ? 'page' : undefined"
        :aria-haspopup="item.to === '/library' && !item.match(route.path) ? 'dialog' : undefined"
        class="group flex min-h-[52px] flex-col items-center justify-center gap-[3px] text-[11px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        :class="isActive(item) ? 'font-semibold text-fg' : 'text-fg-muted'"
        @click="onTap($event, item, navigate)"
      >
        <span
          class="flex h-7 w-[52px] items-center justify-center rounded-full transition-transform duration-100 group-active:scale-[0.92]"
          :class="isActive(item) ? 'bg-surface-2' : 'group-active:bg-surface'"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            :stroke-width="isActive(item) ? 2 : 1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <template v-if="item.to === '/'"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /></template>
            <template v-else-if="item.to === '/search'"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></template>
            <template v-else-if="item.to === '/topics'"><circle cx="6" cy="6" r="2" /><circle cx="6" cy="18" r="2" /><path d="M6 8v8M11 6h9M11 18h9M11 12h6" /></template>
            <path v-else d="M6 3h12v18l-6-4-6 4z" />
          </svg>
        </span>
        {{ item.label }}
      </a>
    </NuxtLink>
  </nav>
</template>
