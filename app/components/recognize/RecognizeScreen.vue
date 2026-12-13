<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useQuranStore, type Verse } from "~/stores/quranStore";
import { useAccountStore } from "~/stores/accountStore";
import { useRecitationStore } from "~/stores/recitationStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { RECORDER_GOOD_SECONDS, RECORDER_MAX_SECONDS, RECORDER_MIN_SECONDS, useRecorder } from "~/composables/useRecorder";

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}
/** match: the heard part as a character range [start, end) in text */
interface Candidate { surah: number; ayah: number; text: string; match?: [number, number] | null }
type Phase = "closed" | "checking" | "gate" | "ready" | "starting" | "listening" | "searching" | "found" | "not_found" | "denied" | "limited" | "error";
type ErrorKind = "noMic" | "unsupported" | "failed" | "verify" | "tooLong" | "format" | "off" | "generic";

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TOKEN_WAIT_MS = 12000;
const SEARCH_TIMEOUT_MS = 30000;
// A mic that was already allowed starts well inside this, so the grey "allow the mic" prompt never flashes
const PERMISSION_PROMPT_DELAY_MS = 300;
const RETRY_AFTER_FALLBACK_S = 60;
const GREY_PHASES: Phase[] = ["not_found", "denied", "limited", "error"];

const open = defineModel<boolean>("open", { required: true });
defineExpose({ start });

const { t } = useI18n();
const account = useAccountStore();
const readerSettings = useReaderSettingsStore();
const config = useRuntimeConfig();
// No await in setup: an async setup exposes start() before its state exists, and the page may call it then
const quranStore = useQuranStore();
const { surahs } = storeToRefs(quranStore);
if (!surahs.value.length) void quranStore.fetchSurahs();
const recorder = useRecorder();

const phase = ref<Phase>("closed");
const errorKind = ref<ErrorKind>("generic");
// "tap": the screen opened without starting the mic (its code was still loading), so the reader taps once more
const readyKind = ref<"ready" | "tap">("tap");
const slowStart = ref(false);
const candidates = ref<Candidate[]>([]);
const translations = ref<Record<string, string>>({});
const copied = ref<boolean | null>(null);
const turnstileBox = ref<HTMLElement | null>(null);
const turnstileInteractive = ref(false);
const panel = ref<HTMLElement | null>(null);
const retryAt = ref(0);
const now = ref(Date.now());
// Seconds of clearly audible sound so far. Cumulative, so the breaths between phrases don't read as a quiet room
const loudSeconds = ref(0);
let lastLevelAt = 0;

const demo = import.meta.dev ? reactive({ on: false, elapsed: 0, level: 0 }) : null;
const elapsed = computed(() => (demo?.on ? demo.elapsed : recorder.elapsed.value));
const level = computed(() => (demo?.on ? demo.level : recorder.level.value));

let widgetId: string | null = null;
let tokenWaiter: ((value: string) => void) | null = null;
// Bumped by every new attempt, close and unmount: an older begin()/finish() that sees it changed stops touching the UI
let run = 0;
let inflight: AbortController | null = null;
let slowTimer: ReturnType<typeof setTimeout> | undefined;
let clock: ReturnType<typeof setInterval> | undefined;

const shown = computed(() => open.value && phase.value !== "closed");
useScrollLock(shown);
useFocusTrap(panel, shown);

const surahName = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? t("voiceSearch.surahFallback", { n: id });

// About −39 dB: above a silent room's floor even with the phone's auto gain, below recitation
const LOUD_LEVEL = 0.45;
const quiet = computed(() => loudSeconds.value < 1.5);
const waitLeft = computed(() => Math.max(0, Math.ceil((retryAt.value - now.value) / 1000)));
const verifying = computed(() => phase.value === "searching" && turnstileInteractive.value);
const permissionPrompt = computed(() => phase.value === "starting" && slowStart.value);

/** [line, small line, animated dots] */
const line = computed<[string, string, boolean]>(() => {
  const p = phase.value;
  if (p === "checking") return [t("voiceSearch.checking"), "", true];
  if (p === "gate") return account.inApp ? [t("voiceSearch.inApp.title"), t("voiceSearch.inApp.hint"), false] : [t("voiceSearch.gate.title"), t("voiceSearch.gate.hint"), false];
  if (p === "ready") return readyKind.value === "tap" ? [t("voiceSearch.tapToStart.title"), t("voiceSearch.tapToStart.hint"), false] : [t("voiceSearch.ready.title"), t("voiceSearch.ready.hint"), false];
  if (permissionPrompt.value) return [t("voiceSearch.perm.title"), t("voiceSearch.perm.hint"), false];
  if (p === "starting") return [t("voiceSearch.listen.title"), t("voiceSearch.listen.hint"), true];
  if (p === "listening") {
    const s = elapsed.value;
    if (s < 1.2) return [t("voiceSearch.listen.title"), t("voiceSearch.listen.hint"), true];
    if (s < RECORDER_GOOD_SECONDS && quiet.value && s > 4) return [t("voiceSearch.listen.quiet"), t("voiceSearch.listen.quietHint"), false];
    if (s < RECORDER_MIN_SECONDS) return [t("voiceSearch.listen.title"), "", true];
    if (s < RECORDER_GOOD_SECONDS) {
      // Search is open from here; the line counts down to the length that matches well
      const left = Math.ceil(RECORDER_GOOD_SECONDS - s);
      return [t(s < 7.5 ? "voiceSearch.listen.keepGoing" : "voiceSearch.listen.almost"), t("voiceSearch.listen.leftHint", { n: left }), false];
    }
    if (s < 13.5) return quiet.value ? [t("voiceSearch.listen.more"), "", true] : [t("voiceSearch.listen.enough"), t("voiceSearch.listen.enoughHint"), false];
    return [t("voiceSearch.listen.soon"), "", true];
  }
  if (verifying.value) return [t("voiceSearch.verify.title"), t("voiceSearch.verify.hint"), false];
  if (p === "searching") return [t("voiceSearch.search.title"), "", true];
  if (p === "found") return [t("voiceSearch.found.title"), "", false];
  if (p === "not_found") return [t("voiceSearch.notFound.title"), t("voiceSearch.notFound.hint"), false];
  if (p === "denied") return [t("voiceSearch.denied.title"), t("voiceSearch.denied.hint"), false];
  if (p === "limited") return [t("voiceSearch.limited.title"), t("voiceSearch.limited.hint"), false];
  if (p === "error") return [t(`voiceSearch.error.${errorKind.value}.title`), t(`voiceSearch.error.${errorKind.value}.hint`), false];
  return ["", "", false];
});

const cta = computed<{ label: string; primary: boolean; action: () => void } | null>(() => {
  const p = phase.value;
  if (p === "ready") return { label: t("voiceSearch.cta.listen"), primary: true, action: begin };
  if (p === "listening" && elapsed.value >= RECORDER_MIN_SECONDS && !recorder.encoding.value) {
    return { label: t("voiceSearch.cta.search"), primary: true, action: finish };
  }
  if (p === "found") return { label: t("voiceSearch.cta.notIt"), primary: false, action: again };
  if (p === "not_found") return { label: t("voiceSearch.cta.again"), primary: false, action: again };
  if (p === "limited" && !waitLeft.value) return { label: t("voiceSearch.cta.again"), primary: false, action: again };
  if (p === "denied" || p === "error") return { label: t("voiceSearch.cta.retry"), primary: false, action: again };
  return null;
});

const waitText = computed(() => {
  if (phase.value !== "limited" || !waitLeft.value) return "";
  const s = waitLeft.value;
  return t("voiceSearch.limited.wait", { time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` });
});

const orb = computed(() => {
  const p = phase.value;
  const fill = p === "listening" ? 0.38 + 0.62 * Math.min(elapsed.value, RECORDER_MAX_SECONDS) / RECORDER_MAX_SECONDS
    : p === "searching" || p === "found" ? 1
      : p === "not_found" ? 0.5
        : p === "denied" || p === "limited" || p === "error" ? 0.45
          : p === "gate" ? 0.4
            : p === "starting" && slowStart.value ? 0.35 : 0.38;
  return {
    fill,
    grey: GREY_PHASES.includes(p) || permissionPrompt.value,
    listening: p === "listening",
    busy: p === "searching",
  };
});

/** Orb placement: full size, smaller while it waits on the reader, small and up top with results */
const place = computed(() => {
  const p = phase.value;
  if (p === "found") return "found";
  if (p === "gate" || p === "denied" || p === "limited" || permissionPrompt.value) return "small";
  return "full";
});

/** The Arabic split around the heard part; a long verse starts a few words before it so the clamp can't hide it */
const results = computed(() => candidates.value.map((c) => ({ ...c, parts: parts(c) })));
function parts(c: Candidate) {
  const text = c.text;
  if (!c.match) return { pre: text, mark: "", post: "" };
  const [a, b] = c.match;
  let pre = text.slice(0, a);
  const before = pre.split(/\s+/).filter(Boolean);
  if (text.length > 140 && before.length > 5) pre = `… ${before.slice(-4).join(" ")} `;
  return { pre, mark: text.slice(a, b), post: text.slice(b) };
}

const turnstileApi = () => window.turnstile as TurnstileApi | undefined;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve) => {
    // Never wait forever: a tag added elsewhere may already have failed and will not fire again
    const timer = setTimeout(resolve, TOKEN_WAIT_MS);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const existing = document.querySelector<HTMLScriptElement>('script[src*="turnstile"]');
    if (existing && existing.dataset.failed !== "1") {
      existing.addEventListener("load", done);
      existing.addEventListener("error", done);
      return;
    }
    existing?.remove();
    const script = document.createElement("script");
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.onload = done;
    script.onerror = () => {
      script.dataset.failed = "1";
      done();
    };
    document.head.appendChild(script);
  });
}

function settleToken(value: string) {
  tokenWaiter?.(value);
  tokenWaiter = null;
}

let scriptLoad: Promise<void> | null = null;
async function startVerification() {
  // One load shared by the open watcher and freshToken(), so a slow script cannot lead to two renders
  scriptLoad ??= loadTurnstileScript().finally(() => { scriptLoad = null; });
  await scriptLoad;
  await nextTick();
  const api = turnstileApi();
  if (!api || !turnstileBox.value || !open.value || widgetId) return;
  // Rendered once per opening; execute() runs the challenge right before each upload
  widgetId = api.render(turnstileBox.value, {
    sitekey: config.public.turnstileSiteKey,
    action: "recognize",
    execution: "execute",
    appearance: "interaction-only",
    theme: getComputedStyle(document.documentElement).colorScheme === "dark" ? "dark" : "light",
    callback: (value: string) => settleToken(value),
    "error-callback": () => settleToken(""),
    "expired-callback": () => settleToken(""),
    "timeout-callback": () => settleToken(""),
    "before-interactive-callback": () => { turnstileInteractive.value = true; },
    "after-interactive-callback": () => { turnstileInteractive.value = false; },
  });
}

function resetTurnstile() {
  settleToken("");
  turnstileInteractive.value = false;
  const api = turnstileApi();
  if (!api || !widgetId) return;
  try {
    api.reset(widgetId);
  }
  catch {
    // A widget whose container is gone cannot be reset; the next opening renders a new one
  }
}

function removeTurnstile() {
  settleToken("");
  turnstileInteractive.value = false;
  const api = turnstileApi();
  const id = widgetId;
  widgetId = null;
  if (!api || !id) return;
  try {
    api.remove(id);
  }
  catch {
    // Already detached
  }
}

/** A fresh single-use token for this upload; empty when Turnstile fails, times out or the search is cancelled */
async function freshToken(signal: AbortSignal): Promise<string> {
  if (!widgetId) await startVerification();
  const api = turnstileApi();
  if (!api || !widgetId || signal.aborted) return "";
  settleToken("");
  return new Promise((resolve) => {
    const timer = setTimeout(() => settleToken(""), TOKEN_WAIT_MS);
    const abort = () => settleToken("");
    signal.addEventListener("abort", abort, { once: true });
    tokenWaiter = (value) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      resolve(value);
    };
    try {
      api.execute(widgetId!);
    }
    catch {
      settleToken("");
    }
  });
}

function fail(kind: ErrorKind) {
  errorKind.value = kind;
  phase.value = "error";
}

function failRecorder() {
  const e = recorder.error.value;
  if (e === "denied") phase.value = "denied";
  else fail(e === "no-mic" ? "noMic" : e === "unsupported" ? "unsupported" : "failed");
}

/** Where an opening lands when it cannot start the mic itself */
function settle() {
  if (account.loading) phase.value = "checking";
  else if (!account.signedIn) phase.value = "gate";
  else phase.value = "ready";
}

/** Must run synchronously inside a tap: recorder.start() opens the AudioContext before its first await (iOS) */
function begin() {
  if (recorder.starting.value || recorder.recording.value) return;
  if (!account.signedIn) {
    settle();
    return;
  }
  const id = ++run;
  const starting = recorder.start();
  phase.value = "starting";
  slowStart.value = false;
  loudSeconds.value = 0;
  lastLevelAt = 0;
  clearTimeout(slowTimer);
  slowTimer = setTimeout(() => { slowStart.value = true; }, PERMISSION_PROMPT_DELAY_MS);
  const recitation = useRecitationStore();
  if (recitation.status === "playing" || recitation.status === "loading") recitation.togglePause();
  void starting.then((started) => {
    clearTimeout(slowTimer);
    if (id !== run) return;
    if (!started) {
      failRecorder();
      return;
    }
    phase.value = "listening";
    void holdScreen(id);
  });
}

async function finish() {
  if (phase.value !== "listening") return;
  phase.value = "searching";
  const id = run;
  releaseScreen();
  const wav = await recorder.stop();
  if (id !== run) return;
  if (!wav) {
    failRecorder();
    return;
  }
  const controller = new AbortController();
  inflight = controller;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const verification = await freshToken(controller.signal);
    if (id !== run) return;
    if (!verification) {
      fail("verify");
      return;
    }
    // ofetch ignores its own timeout option when a signal is passed, so the timeout aborts the same controller
    timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
    const result = await $fetch<{ status: "found"; candidates: Candidate[] } | { status: "not_found" }>("/api/recognize", {
      method: "POST",
      headers: { "content-type": "audio/wav", "x-turnstile-token": verification },
      body: wav,
      signal: controller.signal,
    });
    if (id !== run) return;
    if (result.status === "found" && result.candidates.length) showFound(result.candidates);
    else phase.value = "not_found";
  }
  catch (e) {
    if (id !== run) return;
    const err = e as { statusCode?: number; response?: Response };
    const status = err.statusCode;
    if (status === 401) {
      // The session ended on the server; refresh so the store agrees and signing in again moves the gate on
      void account.refresh();
      phase.value = "gate";
    }
    else if (status === 429) {
      const after = Number(err.response?.headers.get("retry-after"));
      retryAt.value = Date.now() + (after > 0 ? after : RETRY_AFTER_FALLBACK_S) * 1000;
      now.value = Date.now();
      phase.value = "limited";
    }
    else if (status === 403) fail("verify");
    else if (status === 413) fail("tooLong");
    else if (status === 415) fail("format");
    else if (status === 503) fail("off");
    else fail("generic");
  }
  finally {
    clearTimeout(timer);
    if (inflight === controller) inflight = null;
    // Tokens are single use: the next attempt executes the widget again
    resetTurnstile();
  }
}

function showFound(list: Candidate[]) {
  candidates.value = list.slice(0, 3);
  phase.value = "found";
  void loadTranslations(candidates.value);
}

async function loadTranslations(list: Candidate[]) {
  try {
    const response = await fetch("/api/verses/by-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys: list.map((c) => `${c.surah}:${c.ayah}`), sourceId: readerSettings.selectedSourceId }),
    });
    const result: { success: boolean; data: { verses: Verse[] } } = await response.json();
    if (!result.success) return;
    const map: Record<string, string> = {};
    list.forEach((c) => {
      const verse = result.data.verses.find((v) => v.surahNumber === c.surah && v.verseNumber === c.ayah);
      if (verse?.translation) map[`${c.surah}:${c.ayah}`] = verse.translation;
    });
    translations.value = map;
  }
  catch {
    // The Arabic and the link are enough without a translation
  }
}

let wakeLock: WakeLockSentinel | null = null;
async function holdScreen(id: number) {
  try {
    const sentinel = (await navigator.wakeLock?.request("screen")) ?? null;
    // The request can resolve after the listening already ended
    if (id !== run || phase.value !== "listening") void sentinel?.release().catch(() => null);
    else wakeLock = sentinel;
  }
  catch {
    // Not supported or refused: the screen may dim, recording still works
  }
}
function releaseScreen() {
  void wakeLock?.release().catch(() => null);
  wakeLock = null;
}

/** Ends whatever is running: recording, the token wait and the upload */
function abandon() {
  run++;
  clearTimeout(slowTimer);
  inflight?.abort();
  inflight = null;
  settleToken("");
  releaseScreen();
  recorder.cancel();
  if (demo) demo.on = false;
}

function clearResults() {
  candidates.value = [];
  translations.value = {};
}

/** Still inside a rate-limit window: show the countdown rather than record audio that would be refused */
function stillLimited() {
  if (Date.now() >= retryAt.value) return false;
  now.value = Date.now();
  phase.value = "limited";
  return true;
}

/** A tap on ฟังใหม่ / ลองอีกครั้ง: starts listening straight away, inside the same tap */
function again() {
  abandon();
  clearResults();
  readyKind.value = "ready";
  if (!stillLimited()) begin();
}

/** Called by the page straight from the mic tap, so the mic starts inside that gesture */
function start() {
  abandon();
  clearResults();
  copied.value = null;
  readyKind.value = "ready";
  open.value = true;
  if (!stillLimited()) begin();
  if (phase.value === "closed") settle();
  if (account.signedIn) void startVerification();
}

function close() {
  open.value = false;
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(account.shareableUrl());
    copied.value = true;
  }
  catch {
    copied.value = false;
  }
}

recorder.onLimit(() => void finish());

watch(level, (value) => {
  const at = performance.now();
  const step = lastLevelAt ? Math.min(0.1, (at - lastLevelAt) / 1000) : 0;
  lastLevelAt = at;
  if (phase.value === "listening" && value > LOUD_LEVEL) loudSeconds.value += step;
});

watch(phase, (p) => {
  clearInterval(clock);
  if (p === "limited") clock = setInterval(() => { now.value = Date.now(); }, 1000);
});

watch(open, (value) => {
  if (value) {
    // Opened by the page without start(): its code was still loading when the mic was tapped
    if (phase.value === "closed") {
      readyKind.value = "tap";
      settle();
    }
    if (account.signedIn) void startVerification();
  }
  else {
    abandon();
    removeTurnstile();
    clearResults();
    phase.value = "closed";
  }
});

onMounted(() => {
  if (open.value && phase.value === "closed") {
    readyKind.value = "tap";
    settle();
    if (account.signedIn) void startVerification();
  }
  if (import.meta.dev) installDemo();
});

watch(() => account.loading, (loading) => {
  if (!loading && phase.value === "checking") settle();
});

watch(() => account.signedIn, (signedIn) => {
  if (!signedIn || !open.value) return;
  if (phase.value === "gate") {
    readyKind.value = "ready";
    phase.value = "ready";
  }
  void startVerification();
});

onBeforeUnmount(() => {
  abandon();
  removeTurnstile();
  clearInterval(clock);
});

/**
 * Dev only: window.__voiceDemo('listening' | 'searching' | 'verify' | 'found' | 'not_found' | 'denied' | 'limited' |
 * 'gate' | 'perm' | 'error' | 'ready'), to walk every phase without a mic, a sign-in or Whisper
 */
function installDemo() {
  if (!demo) return;
  let timer: ReturnType<typeof setInterval> | undefined;
  (window as unknown as Record<string, unknown>).__voiceDemo = (p: string) => {
    abandon();
    clearInterval(timer);
    clearResults();
    open.value = true;
    turnstileInteractive.value = false;
    slowStart.value = false;
    if (p === "listening") {
      demo.on = true;
      demo.elapsed = 0;
      loudSeconds.value = 0;
      lastLevelAt = 0;
      phase.value = "listening";
      timer = setInterval(() => {
        if (!demo.on) return clearInterval(timer);
        demo.elapsed = Math.min(14.9, demo.elapsed + 0.05);
        const s = demo.elapsed;
        const phrase = Math.max(0, Math.sin(s * 1.15 - 1.2));
        const syll = 0.5 + 0.5 * Math.sin(s * 26.4) * Math.sin(s * 8.2 + 0.5);
        const db = s < 1.1 ? -62 : -58 + phrase ** 0.4 * (20 + 16 * syll);
        demo.level = Math.min(1, Math.max(0, (db + 55) / 35));
      }, 50);
    }
    else if (p === "perm") {
      phase.value = "starting";
      slowStart.value = true;
    }
    else if (p === "verify") {
      phase.value = "searching";
      turnstileInteractive.value = true;
    }
    else if (p === "limited") {
      retryAt.value = Date.now() + 48000;
      now.value = Date.now();
      phase.value = "limited";
    }
    else if (p === "found") {
      // QPC Hafs text, as the server sends it; the heard part is the tail of each verse
      const verses: [number, number, string, number][] = [[67, 12, "إِنَّ ٱلَّذِينَ يَخۡشَوۡنَ رَبَّهُم بِٱلۡغَيۡبِ لَهُم مَّغۡفِرَةٞ وَأَجۡرٞ كَبِيرٞ", 9], [11, 11, "إِلَّا ٱلَّذِينَ صَبَرُواْ وَعَمِلُواْ ٱلصَّٰلِحَٰتِ أُوْلَٰٓئِكَ لَهُم مَّغۡفِرَةٞ وَأَجۡرٞ كَبِيرٞ", 4], [35, 7, "ٱلَّذِينَ كَفَرُواْ لَهُمۡ عَذَابٞ شَدِيدٞۖ وَٱلَّذِينَ ءَامَنُواْ وَعَمِلُواْ ٱلصَّٰلِحَٰتِ لَهُم مَّغۡفِرَةٞ وَأَجۡرٞ كَبِيرٌ", 4]];
      showFound(verses.map(([surah, ayah, text, n]) => {
        const heard = text.split(" ").slice(-n).join(" ");
        return { surah, ayah, text, match: [text.length - heard.length, text.length] as [number, number] };
      }));
    }
    else if (p === "error") fail("generic");
    else phase.value = p as Phase;
  };
}
</script>

<template>
  <Teleport to="body">
    <Transition name="vs-fade">
      <div
        v-if="shown"
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-label="t('voiceSearch.title')"
        class="vs fixed inset-0 z-[110] overflow-hidden bg-canvas text-fg"
        :data-place="place"
        @keydown.esc="close"
      >
        <div class="vs-orb">
          <RecognizeOrb :fill="orb.fill" :level="level" :listening="orb.listening" :busy="orb.busy" :grey="orb.grey" />
        </div>

        <div class="vs-line absolute inset-x-6 flex flex-col items-center gap-1.5 text-center" aria-live="polite">
          <b class="text-[17px] font-medium" :class="{ 'vs-dots': line[2] }">{{ line[0] }}</b>
          <small v-if="line[1]" class="max-w-[290px] text-pretty font-reading text-[13px] leading-relaxed text-fg-muted">{{ line[1] }}</small>

          <div class="mt-2.5 flex w-full max-w-[290px] flex-col gap-2">
            <template v-if="phase === 'gate'">
              <template v-if="account.inApp">
                <button
                  type="button"
                  class="min-h-11 w-full rounded-full bg-fg text-[13px] font-medium text-canvas focus-visible:outline-2 focus-visible:outline-accent"
                  @click="copyLink"
                >
                  {{ copied === null ? t('voiceSearch.inApp.copy') : copied ? t('voiceSearch.inApp.copied') : t('voiceSearch.inApp.copyFailed') }}
                </button>
                <p v-if="copied === false" class="break-all select-all rounded-xl bg-surface px-3 py-2 text-center text-xs text-fg-muted">{{ account.shareableUrl() }}</p>
              </template>
              <template v-else>
                <p v-if="account.failed" class="text-xs text-danger">{{ t('voiceSearch.gate.failed') }}</p>
                <SignInButtons />
              </template>
            </template>
            <!-- Always mounted while open: removing the node kills the Turnstile iframe. Shown only when it asks for a tap -->
            <div :class="verifying ? 'flex justify-center' : 'pointer-events-none absolute size-px overflow-hidden opacity-0'">
              <div ref="turnstileBox" />
            </div>
          </div>
        </div>

        <div v-if="phase === 'found'" class="vs-results absolute inset-x-0 overflow-y-auto px-4 [mask-image:linear-gradient(to_bottom,transparent,black_14px,black_calc(100%-56px),transparent)] [scrollbar-width:none]">
          <div class="mx-auto flex max-w-[560px] flex-col gap-3 pb-14 pt-2">
            <template v-for="(c, i) in results" :key="`${c.surah}:${c.ayah}`">
              <p v-if="i === 1" class="vs-rise mt-2 px-1 text-xs font-medium text-fg-muted" style="animation-delay: 0.45s">{{ t('voiceSearch.found.others') }}</p>
              <NuxtLink
                :to="locationPath({ surah: c.surah, ayah: c.ayah })"
                class="vs-rise flex flex-col gap-2 rounded-2xl bg-surface p-4 focus-visible:outline-2 focus-visible:outline-accent"
                :class="{ 'vs-ring': i === 0 }"
                :style="{ animationDelay: i === 0 ? '0.35s, 0.95s' : `${0.35 + i * 0.1}s` }"
                @click="close"
              >
                <span class="flex items-center gap-2.5">
                  <UiAyahPill :ayah-key="`${c.surah}:${c.ayah}`" tint />
                  <span class="text-sm font-semibold">{{ surahName(c.surah) }}</span>
                </span>
                <span dir="rtl" lang="ar" class="line-clamp-3 text-right font-arabic text-xl leading-loose">{{ c.parts.pre }}<mark
                  v-if="c.parts.mark"
                  :class="i === 0 ? 'rounded-lg bg-accent-tint px-[0.2em] text-accent [box-decoration-break:clone] [-webkit-box-decoration-break:clone]' : 'bg-transparent text-accent'"
                >{{ c.parts.mark }}</mark>{{ c.parts.post }}</span>
                <span v-if="translations[`${c.surah}:${c.ayah}`]" class="line-clamp-3 font-reading text-[15px] leading-[1.7] text-fg-2">{{ translations[`${c.surah}:${c.ayah}`] }}</span>
              </NuxtLink>
            </template>
          </div>
        </div>

        <UiIconButton :aria-label="t('voiceSearch.close')" class="absolute right-2.5 top-[max(8px,env(safe-area-inset-top))] z-[2] text-fg" @click="close">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </UiIconButton>

        <div class="absolute inset-x-7 bottom-[max(30px,calc(env(safe-area-inset-bottom)+16px))] flex min-h-[54px] items-center justify-center">
          <Transition name="vs-cta" mode="out-in">
            <button
              v-if="cta"
              :key="cta.label"
              type="button"
              class="h-[54px] rounded-full px-6 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              :class="cta.primary ? 'bg-fg text-canvas' : 'bg-surface text-fg'"
              @click="cta.action"
            >
              {{ cta.label }}
            </button>
            <p v-else-if="waitText" class="text-sm tabular-nums text-fg-muted">{{ waitText }}</p>
          </Transition>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* Orb, line and results positions: they glide between phases, which utility classes can't animate as one */
.vs {
  --vs-top: env(safe-area-inset-top, 0px);
  --vs-orb-y: calc(var(--vs-top) + max(150px, 33dvh));
  --vs-scale: 1;
  --vs-small: 0.66;
  --vs-gap: 136px;
  --vs-small-gap: 92px;
}
/* A phone on its side: a smaller orb higher up, so the line clears the bottom button */
@media (max-height: 560px) {
  .vs {
    --vs-orb-y: calc(var(--vs-top) + 104px);
    --vs-scale: 0.6;
    --vs-small: 0.5;
    --vs-gap: 82px;
    --vs-small-gap: 70px;
  }
}
.vs-orb {
  position: absolute;
  left: 50%;
  top: var(--vs-orb-y);
  width: 200px;
  height: 200px;
  margin: -100px 0 0 -100px;
  transform: scale(var(--vs-scale));
  transition: transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.vs[data-place="small"] .vs-orb { transform: scale(var(--vs-small)); }
.vs[data-place="found"] .vs-orb { top: calc(var(--vs-top) + 44px); transform: scale(0.32); }
.vs-line {
  top: calc(var(--vs-orb-y) + var(--vs-gap));
  transition: top 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.vs[data-place="small"] .vs-line { top: calc(var(--vs-orb-y) + var(--vs-small-gap)); }
.vs[data-place="found"] .vs-line { top: calc(var(--vs-top) + 86px); }
.vs-results {
  top: calc(var(--vs-top) + 130px);
  bottom: calc(max(30px, env(safe-area-inset-bottom) + 16px) + 70px);
}

.vs-fade-enter-active, .vs-fade-leave-active { transition: opacity 0.35s ease; }
.vs-fade-enter-from, .vs-fade-leave-to { opacity: 0; }
.vs-fade-enter-active .vs-orb { transition: transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1); }
.vs-fade-enter-from .vs-orb { transform: scale(0.2); }

.vs-cta-enter-active, .vs-cta-leave-active { transition: opacity 0.25s, transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1); }
.vs-cta-enter-from, .vs-cta-leave-to { opacity: 0; transform: translateY(10px) scale(0.96); }

.vs-rise { animation: vs-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
@keyframes vs-rise { from { opacity: 0; transform: translateY(20px); } }
/* The best match: a soft accent ring that draws in once the card has risen */
.vs-rise.vs-ring { animation: vs-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both, vs-ring 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
@keyframes vs-ring {
  from { box-shadow: 0 0 0 10px color-mix(in srgb, var(--color-accent) 0%, transparent); }
  to { box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-accent) 45%, transparent); }
}

.vs-dots::after {
  content: "";
  display: inline-block;
  width: 1.2em;
  text-align: left;
  animation: vs-dots 1.2s steps(4) infinite;
}
@keyframes vs-dots {
  0% { content: ""; }
  25% { content: "."; }
  50% { content: ".."; }
  75% { content: "..."; }
}

@media (prefers-reduced-motion: reduce) {
  .vs-orb, .vs-line { transition-duration: 0.01ms; }
  .vs-rise, .vs-dots::after { animation: none; }
  .vs-rise.vs-ring { animation: none; box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-accent) 45%, transparent); }
}
</style>
