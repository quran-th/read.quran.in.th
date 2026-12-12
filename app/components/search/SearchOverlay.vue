<script setup lang="ts">
import { storeToRefs } from "pinia";
import { SEARCH_OVERLAY_INPUT_ID } from "~/composables/useSearchOverlay";
import { useQuranStore } from "~/stores/quranStore";

const { open, draft, handingOff, start, close } = useSearchOverlay();
const route = useRoute();

const panel = ref<HTMLElement | null>(null);
const field = ref<{ input: HTMLInputElement | null } | null>(null);
const input = computed(() => field.value?.input ?? null);

const recognizeOpen = ref(false);
// Mounted on first mic tap so the recorder code loads only when asked for
const recognizeMounted = ref(false);
function openRecognize() {
  close();
  recognizeMounted.value = true;
  recognizeOpen.value = true;
}

// Over the Mushaf the results stay in the overlay so the reader keeps its page; elsewhere
// any non-blank keystroke counts as a search and the results live on /search
const inline = computed(() => route.name === "page-pageNumber");
watch(draft, (value) => {
  if (open.value && !inline.value && value.trim()) start(value);
});

const quranStore = useQuranStore();
const { surahs } = storeToRefs(quranStore);
watch(open, (isOpen) => {
  if (isOpen && inline.value && !surahs.value.length) quranStore.fetchSurahs();
}, { immediate: true });

const { remember } = useRecentSearches();
const results = ref<{ target: string | null } | null>(null);
function submit() {
  if (!inline.value) return start(draft.value);
  const term = draft.value.trim();
  if (!term) return;
  remember(term);
  const target = results.value?.target;
  if (target) navigateTo(target);
}

// Leaving by other means (back button, a link) closes the overlay; the /search handoff closes it itself
watch(() => route.fullPath, () => {
  if (!handingOff.value) close();
});

useScrollLock(open);
useFocusTrap(panel, open, input);
</script>

<template>
  <Teleport to="body">
    <Transition :name="handingOff ? 'search-ov-instant' : 'search-ov'">
      <div
        v-if="open"
        class="fixed inset-0 z-[100] flex justify-center px-3 pt-[max(12px,env(safe-area-inset-top))] md:px-6 md:pt-[12vh]"
        @keydown.esc="close"
      >
        <div class="search-ov-scrim absolute inset-0 bg-night/45 dark:bg-black/60" aria-hidden="true" @click="close" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-label="ค้นหา"
          class="search-ov-panel scrollbar-dot scrollbar-ui relative flex max-h-[min(560px,70dvh)] w-full max-w-[640px] flex-col self-start overflow-y-auto rounded-[20px] bg-canvas text-fg shadow-[0_24px_64px_rgba(17,20,24,0.22),0_2px_6px_rgba(17,20,24,0.08)] dark:bg-surface"
        >
          <form role="search" class="sticky top-0 z-10 flex items-center gap-1 bg-canvas p-3 dark:bg-surface md:p-4" @submit.prevent="submit">
            <SearchField ref="field" v-model="draft" :input-id="SEARCH_OVERLAY_INPUT_ID" @recognize="openRecognize" />
            <UiIconButton aria-label="ปิด" class="-mr-1 shrink-0 text-fg" @click="close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </UiIconButton>
          </form>
          <div class="flex flex-col gap-[18px] px-4 pb-4 pt-1 md:px-5 md:pb-5">
            <template v-if="inline">
              <SearchStart v-if="!draft.trim()" @pick="draft = $event" />
              <SearchResults ref="results" :query="draft" :surahs="surahs" mushaf @navigate="remember(draft.trim())" />
            </template>
            <SearchStart v-else @pick="start" />
          </div>
        </div>
      </div>
    </Transition>
    <LazyRecognizeSheet v-if="recognizeMounted" v-model:open="recognizeOpen" />
  </Teleport>
</template>

<style scoped>
.search-ov-enter-active,
.search-ov-leave-active {
  transition: opacity 0.18s ease;
}
.search-ov-enter-active .search-ov-panel,
.search-ov-leave-active .search-ov-panel {
  transition: transform 0.22s cubic-bezier(0.32, 0.72, 0, 1);
}
.search-ov-enter-from,
.search-ov-leave-to {
  opacity: 0;
}
.search-ov-enter-from .search-ov-panel,
.search-ov-leave-to .search-ov-panel {
  transform: translateY(-12px) scale(0.98);
}
@media (prefers-reduced-motion: reduce) {
  .search-ov-enter-active .search-ov-panel,
  .search-ov-leave-active .search-ov-panel {
    transition: none;
  }
}
</style>
