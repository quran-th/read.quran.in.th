<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useRecitationStore, type LoopRange } from "~/stores/recitationStore";
import { useHifzGuideStore } from "~/stores/hifzGuideStore";
import { useQuranStore } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { getReciterShortNameTh } from "~/data/reciter-names-th";
import PlayerBarView from "~/components/reading/player/PlayerBarView.vue";
import PlayerSettingsSheet from "~/components/reading/player/PlayerSettingsSheet.vue";
import PlayerThaiPromo from "~/components/reading/player/PlayerThaiPromo.vue";

const props = withDefaults(
  defineProps<{
    /** full: reading page (prev / play / next + times); mini: other pages */
    variant?: "full" | "mini";
    /** Ayah range of the mushaf page on screen, offered as a loop range */
    loopRange?: LoopRange | null;
  }>(),
  { variant: "full", loopRange: null },
);

const recitation = useRecitationStore();
const {
  status,
  activeVerseKey,
  chapter,
  reciterId,
  reciters,
  translationAudio,
  phase,
  currentChapterHasTranslation,
  translationAudioIssue,
  ayahElapsedMs,
  ayahDurationMs,
} = storeToRefs(recitation);
const { t } = useI18n();
const quran = useQuranStore();
const hifzGuide = useHifzGuideStore();
const readerSettings = useReaderSettingsStore();
const { selectedSourceId, mukhtasarSourceId } = storeToRefs(readerSettings);

// Shared so other screens (reading settings) can open the same sheet
const settingsOpen = useState("player-settings-open", () => false);
// The phone reader menu opens upward over where the player floats
const readerMenuOpen = useState("reader-menu-open", () => false);

const surah = computed(() => quran.surahs.find((s) => s.id === chapter.value));
const reciterName = computed(() => {
  const r = reciters.value.find((x) => x.id === reciterId.value);
  return r ? getReciterShortNameTh(r) : "";
});

const verse = computed(() => activeVerseKey.value?.split(":")[1]);
const lead = computed(() => {
  if (phase.value === "translation") return verse.value ? `คำอธิบาย · อายะห์ ${verse.value}` : "คำอธิบาย";
  if (verse.value) return `อายะห์ ${verse.value}`;
  // Paused without an active verse = play() was blocked by autoplay policy
  return status.value === "loading" ? "กำลังโหลด…" : "แตะเพื่อเริ่มฟัง";
});

const switchesSource = computed(
  () => mukhtasarSourceId.value !== undefined && selectedSourceId.value !== mukhtasarSourceId.value,
);
const promoDismissed = useCookie<boolean>("translation-audio-promo-dismissed", {
  default: () => false,
  maxAge: 60 * 60 * 24 * 365,
});
// The promo sits over the text, so it waits until the audio is actually playing and steps aside after a while
// (for this visit; only "not now" hides it for good)
const PROMO_SHOW_MS = 15_000;
const promoTimedOut = useState("thai-promo-timed-out", () => false);
const hasPlayed = ref(false);
let promoTimer: ReturnType<typeof setTimeout> | undefined;
watch(status, (s) => {
  if (s === "playing") hasPlayed.value = true;
}, { immediate: true });
const promoWanted = computed(
  () =>
    props.variant === "full" &&
    hasPlayed.value &&
    !promoTimedOut.value &&
    recitation.translationAudioEnabled &&
    translationAudio.value === "off" &&
    currentChapterHasTranslation.value &&
    !promoDismissed.value &&
    !settingsOpen.value &&
    // One floating card at a time: the hifz guide panel goes first
    !hifzGuide.active,
);
const promoRef = ref<{ $el: HTMLElement } | null>(null);
const promoEl = computed(() => promoRef.value?.$el ?? null);
const showPromo = useBottomCard("thai-promo", () => status.value !== "idle" && promoWanted.value, promoEl);
watch(showPromo, (on) => {
  clearTimeout(promoTimer);
  if (on) promoTimer = setTimeout(() => (promoTimedOut.value = true), PROMO_SHOW_MS);
});

// The Thai audio reads Al-Mukhtasar, so the text on screen is switched to match it
function enableTranslationAudio() {
  recitation.setTranslationAudio("mukhtasar");
  if (switchesSource.value) readerSettings.setTranslationSource(mukhtasarSourceId.value);
  promoDismissed.value = true;
}

function enableFromPromo() {
  enableTranslationAudio();
  recitation.reportHint = true;
}

function toggleTranslationAudio() {
  if (translationAudio.value === "mukhtasar") recitation.setTranslationAudio("off");
  else enableTranslationAudio();
}

const issueRef = ref<HTMLElement | null>(null);
const showTranslationIssue = useBottomCard(
  "translation-issue",
  () => status.value !== "idle" && translationAudioIssue.value && translationAudio.value === "mukhtasar" && !settingsOpen.value,
  issueRef,
);

// Tapping the title brings the playing ayah back into view; on browse pages it opens the reader there
const locateRequest = useState("recitation-locate", () => 0);
function locate() {
  if (props.variant === "full") {
    locateRequest.value++;
    return;
  }
  if (!chapter.value) return;
  navigateTo(verse.value ? `/${chapter.value}/${verse.value}` : `/${chapter.value}`);
}

// Distance from the viewport bottom to the bar's top, for floating UI that must clear it (UpdateBar, hifz guide)
const { playerClearance: clearance, navClearance } = useBottomStack();
const wrapperRef = ref<HTMLElement | null>(null);

function measure() {
  const el = wrapperRef.value;
  clearance.value = el?.offsetHeight ? el.offsetHeight + (parseFloat(getComputedStyle(el).bottom) || 0) : 0;
}

// The bar's own size stays put when the nav under it appears or hides, so its offset is re-read then
watch(navClearance, () => nextTick(measure));

watch(wrapperRef, (el, _, onCleanup) => {
  if (!el) {
    clearance.value = 0;
    return;
  }
  const observer = new ResizeObserver(measure);
  observer.observe(el);
  window.addEventListener("resize", measure);
  onCleanup(() => {
    observer.disconnect();
    window.removeEventListener("resize", measure);
  });
});

watch(status, (s) => {
  if (s === "idle") settingsOpen.value = false;
});

onMounted(() => {
  recitation.fetchReciters();
  if (!quran.surahs.length) quran.fetchSurahs();
  readerSettings.fetchTranslationSources();
});

onBeforeUnmount(() => {
  clearTimeout(promoTimer);
  clearance.value = 0;
});
</script>

<template>
  <Transition
    enter-from-class="translate-y-4 opacity-0"
    leave-to-class="translate-y-4 opacity-0"
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
  >
    <div
      v-if="status !== 'idle'"
      v-show="!readerMenuOpen"
      ref="wrapperRef"
      class="pointer-events-none fixed inset-x-0 bottom-[calc(14px_+_var(--reader-nav,env(safe-area-inset-bottom)))] z-40 flex justify-center px-3"
    >
      <div class="pointer-events-auto relative w-full max-w-md">
        <Transition
          enter-from-class="translate-y-2 opacity-0"
          leave-to-class="translate-y-2 opacity-0"
          enter-active-class="transition duration-250 ease-out motion-reduce:transition-none"
          leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
        >
          <PlayerThaiPromo
            v-if="showPromo"
            ref="promoRef"
            class="absolute inset-x-0 bottom-full mb-2"
            :switches-source="switchesSource"
            @enable="enableFromPromo"
            @dismiss="promoDismissed = true"
          />
        </Transition>

        <div role="status" aria-live="polite" class="pointer-events-none absolute inset-x-0 bottom-full mb-2 flex justify-center px-2">
          <p v-if="showTranslationIssue" ref="issueRef" class="rounded-2xl bg-night/95 px-3 py-1.5 text-center text-xs text-white shadow-lg">
            {{ t("recitation.translation_audio_unavailable") }}
          </p>
        </div>

        <PlayerBarView
          :variant="props.variant"
          :playing="status === 'playing'"
          :loading="status === 'loading'"
          :surah-name="surah?.name_thai ?? ''"
          :surah-meaning="surah?.name_meaning_thai ?? ''"
          :lead="lead"
          :lead-muted="!verse"
          :reciter="reciterName"
          :elapsed-ms="ayahElapsedMs"
          :duration-ms="ayahDurationMs"
          :settings-open="settingsOpen"
          @toggle="recitation.togglePause()"
          @prev="recitation.prevVerse()"
          @next="recitation.nextVerse()"
          @settings="settingsOpen = true"
          @locate="locate"
        />
      </div>
    </div>
  </Transition>
  <PlayerSettingsSheet v-model:open="settingsOpen" :page-range="props.loopRange" @toggle-thai="toggleTranslationAudio" />
</template>
