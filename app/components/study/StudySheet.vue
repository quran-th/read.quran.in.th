<script setup lang="ts">
import type { StudyTab } from "~/composables/useStudyContent";

/**
 * Phone study sheet (< 768px), opened by setting useState('study-key') to 'S:A'. Wider screens show the
 * same content in the reader's side panel, so the sheet stays shut there even when the key is set.
 */
const studyKey = useState<string | null>("study-key", () => null);
const tab = ref<StudyTab>("tafsir");

const isPhone = ref(false);
let media: MediaQueryList | null = null;
function syncMedia() {
  isPhone.value = !!media?.matches;
}

const open = computed({
  get: () => isPhone.value && !!studyKey.value,
  set: (value) => {
    if (!value) close();
  },
});

// The phone back gesture closes the sheet: opening pushes a history entry that popstate pops. Shared so the
// reader's teardown can disown the entry before it clears study-key: stepping back then would undo the navigation.
const ownsEntry = useState("study-sheet-owns-entry", () => false);

function onPopState() {
  if (!ownsEntry.value) return;
  ownsEntry.value = false;
  studyKey.value = null;
}

function close() {
  studyKey.value = null;
  if (ownsEntry.value) {
    ownsEntry.value = false;
    history.back();
  }
}

watch(open, (value) => {
  if (!import.meta.client) return;
  if (value && !ownsEntry.value) {
    // Keep vue-router's state on the entry so its own back/forward handling still works
    history.pushState({ ...history.state, studySheet: true }, "");
    ownsEntry.value = true;
  } else if (!value && ownsEntry.value) {
    ownsEntry.value = false;
    history.back();
  }
});

// Each fresh open starts on the explanation tab
watch(studyKey, (key, previous) => {
  if (key && !previous) tab.value = "tafsir";
});

const route = useRoute();
// Address updates that follow the reader's scroll change the ayah param; only a real navigation closes the sheet
watch(() => route.params.id, () => {
  if (open.value) {
    ownsEntry.value = false;
    studyKey.value = null;
  }
});

onMounted(() => {
  media = window.matchMedia("(max-width: 767.98px)");
  syncMedia();
  media.addEventListener("change", syncMedia);
  window.addEventListener("popstate", onPopState);
});

onBeforeUnmount(() => {
  media?.removeEventListener("change", syncMedia);
  window.removeEventListener("popstate", onPopState);
});
</script>

<template>
  <UiSheet v-model:open="open" :title="studyKey ? `ศึกษาอายะห์ ${studyKey}` : 'ศึกษาอายะห์'">
    <!-- StudyContent has its own header; an empty slot would fall back to UiSheet's title -->
    <template #header><span hidden /></template>
    <StudyContent v-if="studyKey" v-model:tab="tab" :verse-key="studyKey" variant="sheet" @close="close" />
  </UiSheet>
</template>
