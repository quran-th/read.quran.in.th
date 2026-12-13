<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useRecitationStore, type LoopRange } from "~/stores/recitationStore";
import { useHifzGuideStore } from "~/stores/hifzGuideStore";
import { useHifzListenStore } from "~/stores/hifzListenStore";
import { useQuranStore } from "~/stores/quranStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { getReciterShortNameTh } from "~/data/reciter-names-th";
import PlayerBarView from "~/components/reading/player/PlayerBarView.vue";
import PlayerSettingsSheet from "~/components/reading/player/PlayerSettingsSheet.vue";
import PlayerSettingsBody from "~/components/reading/player/PlayerSettingsBody.vue";
import PlayerThaiPromo from "~/components/reading/player/PlayerThaiPromo.vue";

const props = withDefaults(
  defineProps<{
    /** full: reading page (prev / play / next + times); header: the full bar, tucked under the Mushaf page's listen button; mini: other pages */
    variant?: "full" | "header" | "mini";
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
  loopMode,
  rangeCount,
  rangeRound,
  rangeEnded,
} = storeToRefs(recitation);
const { t } = useI18n();
const quran = useQuranStore();
const hifzGuide = useHifzGuideStore();
const hifzListen = useHifzListenStore();
const readerSettings = useReaderSettingsStore();
const { selectedSourceId, mukhtasarSourceId } = storeToRefs(readerSettings);

// Shared so other screens (reading settings) can open the same sheet
const settingsOpen = useState("player-settings-open", () => false);

const surah = computed(() => quran.surahs.find((s) => s.id === chapter.value));
const reciterName = computed(() => {
  const r = reciters.value.find((x) => x.id === reciterId.value);
  return r ? getReciterShortNameTh(r) : "";
});

const verse = computed(() => activeVerseKey.value?.split(":")[1]);
const lead = computed(() => {
  if (rangeEnded.value) return rangeRound.value === 1 ? "ฟังจบช่วงแล้ว" : `ฟังครบ ${rangeRound.value} รอบ`;
  if (phase.value === "translation") return verse.value ? `คำอธิบาย · อายะห์ ${verse.value}` : "คำอธิบาย";
  if (verse.value) {
    const ayah = `อายะห์ ${verse.value}`;
    if (loopMode.value !== "range" || rangeCount.value === 1) return ayah;
    return rangeCount.value === 0 ? `รอบ ${rangeRound.value} · ${ayah}` : `รอบ ${rangeRound.value}/${rangeCount.value} · ${ayah}`;
  }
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
    props.variant !== "mini" &&
    hasPlayed.value &&
    !promoTimedOut.value &&
    recitation.translationAudioEnabled &&
    translationAudio.value === "off" &&
    currentChapterHasTranslation.value &&
    !promoDismissed.value &&
    !settingsOpen.value &&
    // One floating card at a time: the hifz guide and listen panels go first
    !hifzGuide.active &&
    !hifzListen.active,
);
// Declared before the cards below read it: a player that mounts already playing (?play links) evaluates them at once
const autoHidden = ref(false);
const promoRef = ref<{ $el: HTMLElement } | null>(null);
const promoEl = computed(() => promoRef.value?.$el ?? null);
const showPromo = useBottomCard("thai-promo", () => status.value !== "idle" && !autoHidden.value && promoWanted.value, promoEl);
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

// A paused player the reader has scrolled away from slides out of the way; audio starting, a decisive scroll
// up or reaching the page bottom brings it back. The store stays paused at the same ayah.
const HIDE_SCROLL_SCREENS = 1;
const REVEAL_UP_PX = 120;
const UP_GESTURE_GAP_MS = 250;
const BOTTOM_SLACK_PX = 2;

watch(
  () => [status.value, props.variant] as const,
  ([s, variant], _, onCleanup) => {
    autoHidden.value = false;
    if (s !== "paused" || variant !== "full") return;
    let lastY = window.scrollY;
    let travelled = 0;
    let upRun = 0;
    let lastUpAt = 0;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const delta = y - lastY;
        lastY = y;
        if (!delta) return;
        const now = performance.now();
        if (delta < 0) {
          upRun = now - lastUpAt > UP_GESTURE_GAP_MS ? -delta : upRun - delta;
          lastUpAt = now;
        } else upRun = 0;
        const atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - BOTTOM_SLACK_PX;
        if (autoHidden.value) {
          if (upRun >= REVEAL_UP_PX || atBottom) {
            autoHidden.value = false;
            travelled = 0;
          }
          return;
        }
        travelled += Math.abs(delta);
        if (travelled >= window.innerHeight * HIDE_SCROLL_SCREENS && !atBottom) {
          autoHidden.value = true;
          upRun = 0;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onCleanup(() => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    });
  },
  { immediate: true },
);

const issueRef = ref<HTMLElement | null>(null);
const showTranslationIssue = useBottomCard(
  "translation-issue",
  () => status.value !== "idle" && !autoHidden.value && translationAudioIssue.value && translationAudio.value === "mukhtasar" && !settingsOpen.value,
  issueRef,
);

// Tapping the title brings the playing ayah back into view; on browse pages it opens the reader there
const locateRequest = useState("recitation-locate", () => 0);
function locate() {
  if (props.variant !== "mini") {
    locateRequest.value++;
    return;
  }
  if (!chapter.value) return;
  navigateTo(verse.value ? `/${chapter.value}/${verse.value}` : `/${chapter.value}`);
}

// On the Mushaf page the player opens from the listen chip (under it in the top header, above it in the phone
// toolbar), stays a moment, then folds back into it
const inHeader = computed(() => props.variant === "header");
// A phone on its side has the top bar too (the topbar variant in main.css), so the player hangs from its chip there
const paneWidth = usePaneMode();
const shortLandscape = useShortLandscape();
const wide = computed(() => paneWidth.value || shortLandscape.value);
// The phone's listen button sits in the bottom toolbar, so there the player rises above it
const fromTop = computed(() => inHeader.value && wide.value);
const PEEK_MS = 4000;
// Once the reader has had the pointer or focus on it, it goes soon after they leave
const LINGER_MS = 900;
const peekOpen = useState("header-player-open", () => false);
const pointerInside = useState("header-player-hover", () => false);
const focusInside = ref(false);
let peekTimer: ReturnType<typeof setTimeout> | undefined;
let touched = false;

watch(status, (s, prev) => {
  if (!inHeader.value) return;
  if (s === "idle") peekOpen.value = false;
  else if (prev === "idle") peekOpen.value = true;
});
// A finished range waits for a replay, so the button has to be in view
watch(rangeEnded, (ended) => {
  if (ended && inHeader.value && status.value !== "idle") peekOpen.value = true;
});
watch(peekOpen, (open) => {
  if (!open) touched = false;
});

watch(
  () => [peekOpen.value, pointerInside.value, focusInside.value, settingsOpen.value, showPromo.value, showTranslationIssue.value, rangeEnded.value],
  () => {
    clearTimeout(peekTimer);
    const held = rangeEnded.value || pointerInside.value || focusInside.value || settingsOpen.value || showPromo.value || showTranslationIssue.value;
    if (held) touched = true;
    if (inHeader.value && peekOpen.value && !held) peekTimer = setTimeout(() => (peekOpen.value = false), touched ? LINGER_MS : PEEK_MS);
  },
);

// A tap anywhere outside the open player folds it back into its chip at once. The chip itself is left
// to its own toggle, or the two would cancel out
function onOutsidePeek(e: PointerEvent) {
  const target = e.target as Element | null;
  if (!target || wrapperRef.value?.contains(target) || target.closest('[aria-label="ตัวเล่นเสียงอ่าน"]')) return;
  settingsOpen.value = false;
  peekOpen.value = false;
}

watch(
  () => inHeader.value && peekOpen.value,
  (open, _, onCleanup) => {
    if (!open || !import.meta.client) return;
    document.addEventListener("pointerdown", onOutsidePeek, true);
    onCleanup(() => document.removeEventListener("pointerdown", onOutsidePeek, true));
  },
  { immediate: true },
);

function onFocusOut(e: FocusEvent) {
  focusInside.value = (e.currentTarget as HTMLElement).contains(e.relatedTarget as Node);
}

// Distance from the viewport bottom to the bar's top, for floating UI that must clear it (UpdateBar, hifz guide)
const { playerClearance: clearance, navClearance } = useBottomStack();
const wrapperRef = ref<HTMLElement | null>(null);
const barRef = ref<HTMLElement | null>(null);

function measure() {
  if (inHeader.value || autoHidden.value) {
    clearance.value = 0;
    return;
  }
  // The bar alone: settings opening above it must not push the page around
  // and sizes, not positions, so the bar's slide-in doesn't skew it
  const bar = barRef.value;
  const el = wrapperRef.value;
  clearance.value = bar?.offsetHeight && el ? bar.offsetHeight + (parseFloat(getComputedStyle(el).bottom) || 0) : 0;
}

// The bar's own size stays put when the nav under it appears or hides, so its offset is re-read then
watch([navClearance, autoHidden], () => nextTick(measure));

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

// The settings open out of the player card itself, the same width: below a player under the top header,
// above one at the bottom. The phone's scrolling-reader bar, and settings asked for while no player shows, keep the sheet

const cardShown = computed(() => status.value !== "idle" && (!inHeader.value || peekOpen.value));
const settingsAttached = computed(() => (wide.value || inHeader.value) && status.value !== "idle" && props.variant !== "mini");
const sheetOpen = computed({
  get: () => settingsOpen.value && !settingsAttached.value,
  set: (v: boolean) => (settingsOpen.value = v),
});
const panelOpen = computed(() => settingsOpen.value && settingsAttached.value && cardShown.value);

watch(settingsOpen, (open) => {
  if (open && settingsAttached.value && inHeader.value) peekOpen.value = true;
});

const cardRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);

function closeSettings(refocus: boolean) {
  settingsOpen.value = false;
  if (refocus) cardRef.value?.querySelector<HTMLElement>('[aria-label="ตั้งค่าเสียงอ่าน"]')?.focus({ preventScroll: true });
}

function onPanelKeydown(e: KeyboardEvent) {
  if (e.key !== "Escape") return;
  e.stopPropagation();
  closeSettings(true);
}

// A click anywhere outside the card folds the settings back in
function onOutsidePointer(e: PointerEvent) {
  if (cardRef.value && !cardRef.value.contains(e.target as Node)) closeSettings(false);
}

// Left alone for a moment, the settings fold away, then the player folds into its chip: two steps, one after
// the other. Any pointer move, scroll or key inside the card keeps them
const SETTINGS_IDLE_MS = 6000;
// The settings' fold (250ms) and a beat before the player follows
const FOLD_STEP_MS = 650;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let foldTimer: ReturnType<typeof setTimeout> | undefined;
function bumpIdle() {
  clearTimeout(idleTimer);
  clearTimeout(foldTimer);
  if (!panelOpen.value) return;
  idleTimer = setTimeout(() => {
    const hadFocus = !!cardRef.value?.contains(document.activeElement);
    settingsOpen.value = false;
    if (!inHeader.value) {
      if (hadFocus) closeSettings(true);
      return;
    }
    foldTimer = setTimeout(() => {
      // The chip takes focus back, since the player it was in is going
      if (hadFocus) [...document.querySelectorAll<HTMLElement>('[aria-label="ตัวเล่นเสียงอ่าน"]')].find(el => el.offsetParent)?.focus({ preventScroll: true });
      peekOpen.value = false;
    }, FOLD_STEP_MS);
  }, SETTINGS_IDLE_MS);
}

watch(panelOpen, async (open, _, onCleanup) => {
  if (open) bumpIdle();
  else clearTimeout(idleTimer);
  if (!open) return;
  await nextTick();
  panelRef.value?.focus({ preventScroll: true });
  document.addEventListener("pointerdown", onOutsidePointer, true);
  onCleanup(() => document.removeEventListener("pointerdown", onOutsidePointer, true));
});

onMounted(() => {
  recitation.fetchReciters();
  if (!quran.surahs.length) quran.fetchSurahs();
  readerSettings.fetchTranslationSources();
});

onBeforeUnmount(() => {
  clearTimeout(promoTimer);
  clearTimeout(peekTimer);
  clearTimeout(idleTimer);
  clearTimeout(foldTimer);
  peekOpen.value = false;
  clearance.value = 0;
});
</script>

<template>
  <Teleport :to="wide ? '#header-player' : '#phone-player'" defer :disabled="!inHeader">
  <Transition
    :enter-from-class="fromTop ? '-translate-y-3 opacity-0' : 'translate-y-4 opacity-0'"
    :leave-to-class="fromTop ? '-translate-y-3 opacity-0' : 'translate-y-4 opacity-0'"
    :enter-active-class="inHeader ? 'transition duration-250 ease-out motion-reduce:transition-none' : 'transition duration-200 ease-out motion-reduce:transition-none'"
    :leave-active-class="inHeader ? 'transition duration-200 ease-in motion-reduce:transition-none' : 'transition duration-150 ease-in motion-reduce:transition-none'"
  >
    <div
      v-if="status !== 'idle' && (!inHeader || peekOpen)"
      ref="wrapperRef"
      :class="inHeader
        ? (wide ? 'w-[420px]' : 'w-full max-w-md')
        : 'pointer-events-none fixed inset-x-0 bottom-[calc(14px_+_var(--reader-nav,env(safe-area-inset-bottom)))] z-40 flex justify-center px-3'"
      @focusin="focusInside = true"
      @focusout="onFocusOut"
    >
      <div
        class="pointer-events-auto relative w-full transition-[translate,opacity] duration-250 ease-out motion-reduce:transition-opacity"
        :class="[inHeader ? '' : 'max-w-md', autoHidden && 'pointer-events-none translate-y-[calc(100%+3.5rem)] opacity-0 motion-reduce:translate-y-0']"
        :inert="autoHidden"
      >
        <Transition
          enter-from-class="translate-y-2 opacity-0"
          leave-to-class="translate-y-2 opacity-0"
          enter-active-class="transition duration-250 ease-out motion-reduce:transition-none"
          leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
        >
          <PlayerThaiPromo
            v-if="showPromo"
            ref="promoRef"
            class="absolute inset-x-0"
            :class="fromTop ? 'top-full mt-2' : 'bottom-full mb-2'"
            :switches-source="switchesSource"
            @enable="enableFromPromo"
            @dismiss="promoDismissed = true"
          />
        </Transition>

        <div role="status" aria-live="polite" class="pointer-events-none absolute inset-x-0 flex justify-center px-2" :class="fromTop ? 'top-full mt-2' : 'bottom-full mb-2'">
          <p v-if="showTranslationIssue" ref="issueRef" class="rounded-2xl bg-night/95 px-3 py-1.5 text-center text-xs text-white shadow-lg">
            {{ t("recitation.translation_audio_unavailable") }}
          </p>
        </div>

        <div
          ref="cardRef"
          class="flex overflow-hidden rounded-[14px] bg-night text-white shadow-[0_10px_30px_rgba(17,20,24,0.25)]"
          :class="fromTop ? 'flex-col' : 'flex-col-reverse'"
          @pointermove.passive="bumpIdle"
          @pointerdown="bumpIdle"
          @wheel.passive="bumpIdle"
          @scroll.capture.passive="bumpIdle"
          @keydown="bumpIdle"
          @input="bumpIdle"
        >
          <div ref="barRef">
            <PlayerBarView
              flat
              :variant="props.variant === 'mini' ? 'mini' : 'full'"
          :playing="status === 'playing'"
          :loading="status === 'loading'"
          :surah-name="surah?.name_thai ?? ''"
          :surah-meaning="surah?.name_meaning_thai ?? ''"
          :lead="lead"
          :lead-muted="!verse || rangeEnded"
          :ended="rangeEnded"
          :reciter="reciterName"
          :elapsed-ms="ayahElapsedMs"
          :duration-ms="ayahDurationMs"
          :settings-open="settingsOpen"
          @toggle="recitation.togglePause()"
          @prev="recitation.prevVerse()"
          @next="recitation.nextVerse()"
              @settings="settingsOpen ? closeSettings(true) : (settingsOpen = true)"
              @locate="locate"
            />
          </div>
          <!-- Rows open from 0 to their height, so the card grows out of the bar rather than a panel appearing -->
          <!-- The sheet's slide curve; the rows shift in from the bar's side as the card grows -->
          <Transition
            :enter-from-class="`grid-rows-[0fr] opacity-0 ${fromTop ? '[&>div]:-translate-y-4' : '[&>div]:translate-y-4'}`"
            enter-to-class="grid-rows-[1fr]"
            leave-from-class="grid-rows-[1fr]"
            :leave-to-class="`grid-rows-[0fr] opacity-0 ${fromTop ? '[&>div]:-translate-y-4' : '[&>div]:translate-y-4'}`"
            enter-active-class="transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] [&>div]:transition-transform [&>div]:duration-300 [&>div]:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none motion-reduce:[&>div]:transition-none"
            leave-active-class="transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] [&>div]:transition-transform [&>div]:duration-250 [&>div]:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none motion-reduce:[&>div]:transition-none"
          >
            <div v-if="panelOpen" class="grid">
              <div class="min-h-0 overflow-hidden">
                <div
                  ref="panelRef"
                  role="region"
                  aria-label="ตั้งค่าเสียงอ่าน"
                  tabindex="-1"
                  class="scrollbar-dot scrollbar-ui max-h-[min(640px,calc(100dvh-180px))] overflow-y-auto px-4 pb-2 outline-none"
                  :class="fromTop ? 'pt-1' : 'pt-2'"
                  @keydown="onPanelKeydown"
                >
                  <PlayerSettingsBody :page-range="props.loopRange" @toggle-thai="toggleTranslationAudio" @close="closeSettings(true)" />
                </div>
              </div>
            </div>
          </Transition>
        </div>
      </div>
    </div>
  </Transition>
  </Teleport>
  <PlayerSettingsSheet v-model:open="sheetOpen" :page-range="props.loopRange" @toggle-thai="toggleTranslationAudio" />
</template>
