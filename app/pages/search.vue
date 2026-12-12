<script setup lang="ts">
import { SEARCH_OVERLAY_INPUT_ID } from "~/composables/useSearchOverlay";

definePageMeta({ bottomNav: true });
useSeoMeta({ title: "ค้นหา - อัลกุรอานแปลไทย", robots: "noindex" });

const route = useRoute();
const router = useRouter();
const surahs = await useSurahs();

const query = ref(typeof route.query.q === "string" ? route.query.q : "");
const field = ref<{ input: HTMLInputElement | null } | null>(null);
const recognizeOpen = ref(false);
// Mounted on first mic tap so the recorder code stays out of the /search chunk
const recognizeMounted = ref(false);
function openRecognize() {
  recognizeMounted.value = true;
  recognizeOpen.value = true;
}
const recognizeEnabled = useRuntimeConfig().public.verseFinder !== false;
const { remember: rememberTerm } = useRecentSearches();
const overlay = useSearchOverlay();

const trimmed = computed(() => query.value.trim());
const results = ref<{ target: string | null } | null>(null);

let syncTimer: ReturnType<typeof setTimeout> | undefined;
watch(query, (value) => {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const q = value.trim();
    router.replace({ query: q ? { q } : {} });
  }, 300);
});

function remember(term = trimmed.value) {
  rememberTerm(term);
}

function submit() {
  remember();
  const target = results.value?.target;
  if (target) navigateTo(target);
}

function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
}

onMounted(() => {
  const input = field.value?.input;
  if (!input) return;
  if (overlay.handingOff.value) {
    // Arrived from the search overlay: take its latest text, caret and focus so typing carries on
    const from = document.getElementById(SEARCH_OVERLAY_INPUT_ID);
    const caret = from instanceof HTMLInputElement ? from.selectionStart : null;
    query.value = overlay.draft.value;
    input.value = query.value;
    input.focus({ preventScroll: true });
    if (caret !== null) input.setSelectionRange(caret, caret);
    overlay.close();
    overlay.handingOff.value = false;
    return;
  }
  if (window.matchMedia("(min-width: 768px)").matches) input.focus();
});
onBeforeUnmount(() => {
  clearTimeout(syncTimer);
});
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-col bg-canvas px-4 text-fg md:px-6">
    <form role="search" class="flex items-center gap-2 pb-3 pt-4 md:pt-8" @submit.prevent="submit">
      <UiIconButton aria-label="กลับ" class="-ml-2 text-fg md:hidden" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      </UiIconButton>
      <SearchField ref="field" v-model="query" input-id="q" @recognize="openRecognize" />
    </form>

    <div class="flex flex-col gap-[18px] pb-6 pt-1">
      <SearchStart v-if="!trimmed" @pick="query = $event" />

      <SearchResults ref="results" :query="query" :surahs="surahs" @navigate="remember()" />
    </div>
    <LazyRecognizeSheet v-if="recognizeEnabled && recognizeMounted" v-model:open="recognizeOpen" />
  </div>
</template>
