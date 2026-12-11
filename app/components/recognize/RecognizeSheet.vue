<script setup lang="ts">
import type { Verse } from "~/stores/quranStore";
import { useAccountStore } from "~/stores/accountStore";
import { useRecitationStore } from "~/stores/recitationStore";
import { useReaderSettingsStore } from "~/stores/readerSettingsStore";
import { RECORDER_MIN_SECONDS, useRecorder } from "~/composables/useRecorder";

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}
interface Candidate { surah: number; ayah: number; text: string }
type Phase = "idle" | "listening" | "searching" | "found" | "not_found" | "error";

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TOKEN_WAIT_MS = 12000;
const SEARCH_TIMEOUT_MS = 30000;

const open = defineModel<boolean>("open", { required: true });

const account = useAccountStore();
const readerSettings = useReaderSettingsStore();
const config = useRuntimeConfig();
const surahs = await useSurahs();
const recorder = useRecorder();

const phase = ref<Phase>("idle");
const errorMessage = ref("");
const needsSignIn = ref(false);
const candidates = ref<Candidate[]>([]);
const translations = ref<Record<string, string>>({});
const copied = ref<boolean | null>(null);
const turnstileBox = ref<HTMLElement | null>(null);
const turnstileInteractive = ref(false);

let widgetId: string | null = null;
let tokenWaiter: ((value: string) => void) | null = null;
// Bumped by retry, close and unmount: an older begin()/finish() that sees it changed stops touching the UI
let run = 0;
let inflight: AbortController | null = null;

const canStop = computed(() => recorder.elapsed.value >= RECORDER_MIN_SECONDS);
const fullScreen = computed(() => open.value && (phase.value === "listening" || phase.value === "searching"));

const recorderErrors = {
  denied: "ยังไม่ได้อนุญาตให้ใช้ไมโครโฟน เปิดสิทธิ์ในการตั้งค่าของเบราว์เซอร์ แล้วลองอีกครั้ง",
  "no-mic": "ไม่พบไมโครโฟนในเครื่องนี้",
  unsupported: "เบราว์เซอร์นี้ยังบันทึกเสียงไม่ได้ ลองเปิดใน Safari หรือ Chrome",
  failed: "บันทึกเสียงไม่สำเร็จ ลองอีกครั้ง",
} as const;

const surahName = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai ?? `ซูเราะห์ที่ ${id}`;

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

function fail(message: string, signIn = false) {
  errorMessage.value = message;
  needsSignIn.value = signIn;
  phase.value = "error";
}

/** Tap handler: recorder.start() must run before any await so the AudioContext starts inside the gesture */
async function begin() {
  if (recorder.starting.value || phase.value !== "idle") return;
  const id = run;
  const starting = recorder.start();
  const recitation = useRecitationStore();
  if (recitation.status === "playing" || recitation.status === "loading") recitation.togglePause();
  const started = await starting;
  if (id !== run) return;
  if (!started) {
    fail(recorderErrors[recorder.error.value ?? "failed"]);
    return;
  }
  phase.value = "listening";
  void holdScreen(id);
}

async function finish() {
  if (phase.value !== "listening") return;
  phase.value = "searching";
  const id = run;
  releaseScreen();
  const wav = await recorder.stop();
  if (id !== run) return;
  if (!wav) {
    fail(recorderErrors[recorder.error.value ?? "failed"]);
    return;
  }
  const controller = new AbortController();
  inflight = controller;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const verification = await freshToken(controller.signal);
    if (id !== run) return;
    if (!verification) {
      fail("ยืนยันตัวตนไม่สำเร็จ ลองอีกครั้ง");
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
    if (result.status === "found" && result.candidates.length) {
      candidates.value = result.candidates.slice(0, 3);
      phase.value = "found";
      void loadTranslations(candidates.value);
    }
    else {
      phase.value = "not_found";
    }
  }
  catch (e) {
    if (id !== run) return;
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 401) fail("ต้องเข้าสู่ระบบก่อนจึงจะค้นหาจากเสียงได้", true);
    else if (status === 403) fail("ยืนยันตัวตนไม่ผ่าน ลองอีกครั้ง");
    else if (status === 413) fail("เสียงยาวเกินไป ลองอีกครั้งโดยไม่เกิน 15 วินาที");
    else if (status === 415) fail("เบราว์เซอร์นี้ส่งเสียงในรูปแบบที่ใช้ไม่ได้");
    else if (status === 429) fail("ลองหลายครั้งติดกันแล้ว รอสักครู่ แล้วลองใหม่");
    else if (status === 503) fail("ค้นหาจากเสียงปิดให้บริการชั่วคราว");
    else fail("ค้นหาไม่สำเร็จ ลองอีกครั้ง");
  }
  finally {
    clearTimeout(timer);
    if (inflight === controller) inflight = null;
    // Tokens are single use: the next attempt executes the widget again
    resetTurnstile();
  }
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
  inflight?.abort();
  inflight = null;
  settleToken("");
  releaseScreen();
  recorder.cancel();
}

function retry() {
  abandon();
  candidates.value = [];
  translations.value = {};
  phase.value = "idle";
}

function dismiss() {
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

watch(open, (value) => {
  if (value) {
    retry();
    copied.value = null;
    if (account.signedIn) void startVerification();
  }
  else {
    abandon();
    removeTurnstile();
  }
});

// Mounted lazily on the first mic tap, already open: the watch above never sees that change
onMounted(() => {
  if (open.value && account.signedIn) void startVerification();
});

watch(() => account.signedIn, (signedIn) => {
  if (open.value && signedIn) void startVerification();
});

onBeforeUnmount(() => {
  abandon();
  removeTurnstile();
});
</script>

<template>
  <RecognizeListeningScreen
    v-if="fullScreen"
    :elapsed="recorder.elapsed.value"
    :level="recorder.level.value"
    :can-stop="canStop"
    :encoding="recorder.encoding.value"
    :searching="phase === 'searching'"
    @cancel="retry"
    @stop="finish"
  />
  <!-- Outside UiSheet so it survives the switch to the full-screen view; shown only when Turnstile asks for a tap -->
  <Teleport to="body">
    <div
      :class="turnstileInteractive
        ? 'fixed inset-x-0 bottom-0 z-[120] flex justify-center bg-canvas px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-menu'
        : 'pointer-events-none fixed bottom-0 left-0 size-px overflow-hidden opacity-0'"
    >
      <div ref="turnstileBox" />
    </div>
  </Teleport>
  <UiSheet :open="open && !fullScreen" title="ค้นหาจากเสียง" @update:open="open = $event">
    <div class="flex flex-col gap-4 pb-2">
      <p v-if="account.loading" class="py-8 text-center text-sm text-fg-muted">กำลังตรวจสอบบัญชี…</p>

      <!-- Signed out -->
      <div v-else-if="!account.signedIn" class="rounded-2xl bg-surface px-4 py-4">
        <template v-if="account.inApp">
          <p class="text-sm font-medium">เปิดใน Safari หรือ Chrome ก่อนเข้าสู่ระบบ</p>
          <p class="mt-1 text-xs leading-relaxed text-fg-muted">เบราว์เซอร์ในแอปอย่าง LINE หรือ Messenger เข้าสู่ระบบได้ไม่สมบูรณ์ คัดลอกลิงก์ไปเปิดในเบราว์เซอร์ของมือถือ</p>
          <button
            type="button"
            class="mt-3 min-h-11 w-full rounded-full bg-fg text-[13px] font-medium text-canvas focus-visible:outline-2 focus-visible:outline-accent"
            @click="copyLink"
          >
            {{ copied === null ? 'คัดลอกลิงก์' : copied ? 'คัดลอกแล้ว นำไปเปิดใน Safari หรือ Chrome' : 'คัดลอกไม่ได้ กดค้างที่ลิงก์ด้านล่าง' }}
          </button>
          <p v-if="copied === false" class="mt-2 break-all select-all rounded-xl bg-canvas px-3 py-2 text-center text-xs text-fg-muted">{{ account.shareableUrl() }}</p>
        </template>
        <template v-else>
          <p class="text-sm font-medium">ได้ยินอายะห์ แต่นึกไม่ออกว่าอยู่ตรงไหน</p>
          <p class="mt-1 text-xs leading-relaxed text-fg-muted">เข้าสู่ระบบก่อน แล้วเปิดเสียงอ่านหรืออ่านออกเสียงใกล้ ๆ ไมโครโฟน เราจะหาให้ว่าอยู่ซูเราะห์ไหน</p>
          <p v-if="account.failed" class="mt-1.5 text-xs text-danger">เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง</p>
          <!-- LINE branding: #06C755 base, LINE's own icon, white text, 10%/30% black overlay on hover/press -->
          <button
            type="button"
            class="mt-3 flex h-11 w-full items-center justify-center gap-1 overflow-hidden rounded-full bg-[#06c755] pr-3 text-sm font-semibold text-white hover:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.1)] active:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.3)]"
            @click="account.signIn()"
          >
            <img src="/line-icon.png" alt="" width="44" height="44" class="size-11 shrink-0">
            <span>เข้าสู่ระบบด้วย LINE</span>
          </button>
        </template>
      </div>

      <template v-else>
        <div v-if="phase === 'idle'" class="flex flex-col items-center gap-3 py-4 text-center">
          <button
            type="button"
            aria-label="เริ่มฟัง"
            :disabled="recorder.starting.value"
            class="flex size-20 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            @click="begin"
          >
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          </button>
          <p class="text-sm font-medium">แตะแล้วให้ไมโครโฟนฟังเสียงอ่าน</p>
          <p class="max-w-[300px] text-xs leading-relaxed text-fg-muted">ฟังอย่างน้อย 10 วินาทีจะแม่นกว่า และไม่เกิน 15 วินาที</p>
        </div>

        <div v-else-if="phase === 'found'" class="flex flex-col gap-3">
          <p class="text-xs text-fg-muted">น่าจะเป็นอายะห์เหล่านี้</p>
          <NuxtLink
            v-for="c in candidates"
            :key="`${c.surah}:${c.ayah}`"
            :to="locationPath({ surah: c.surah, ayah: c.ayah })"
            class="flex flex-col gap-2 rounded-2xl bg-surface p-4 focus-visible:outline-2 focus-visible:outline-accent"
            @click="dismiss"
          >
            <span class="flex items-center gap-2.5">
              <UiAyahPill :ayah-key="`${c.surah}:${c.ayah}`" tint />
              <span class="text-sm font-semibold">{{ surahName(c.surah) }}</span>
            </span>
            <span dir="rtl" lang="ar" class="line-clamp-3 text-right font-arabic text-xl leading-loose">{{ c.text }}</span>
            <span v-if="translations[`${c.surah}:${c.ayah}`]" class="line-clamp-3 font-reading text-[15px] leading-[1.7] text-fg-2">{{ translations[`${c.surah}:${c.ayah}`] }}</span>
          </NuxtLink>
          <button type="button" class="min-h-11 rounded-full bg-surface-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-accent" @click="retry">ไม่ใช่ ลองใหม่</button>
        </div>

        <div v-else-if="phase === 'not_found'" class="flex flex-col items-center gap-2 py-4 text-center">
          <p class="text-sm font-medium">ยังหาอายะห์นี้ไม่เจอ</p>
          <p class="max-w-[300px] text-xs leading-relaxed text-fg-muted">ลองอีกครั้ง โดยให้ฟังนานขึ้นอีกหน่อย หรือขยับเข้าใกล้ต้นเสียงและลดเสียงรบกวน</p>
          <button type="button" class="mt-2 min-h-11 w-full rounded-full bg-fg text-sm font-medium text-canvas focus-visible:outline-2 focus-visible:outline-accent" @click="retry">ลองอีกครั้ง</button>
        </div>

        <div v-else class="flex flex-col items-center gap-2 py-4 text-center" role="alert">
          <p class="text-sm font-medium">{{ errorMessage }}</p>
          <button
            v-if="needsSignIn"
            type="button"
            class="mt-2 min-h-11 w-full rounded-full bg-[#06c755] text-sm font-semibold text-white"
            @click="account.signIn()"
          >
            เข้าสู่ระบบด้วย LINE
          </button>
          <button v-else type="button" class="mt-2 min-h-11 w-full rounded-full bg-fg text-sm font-medium text-canvas focus-visible:outline-2 focus-visible:outline-accent" @click="retry">ลองอีกครั้ง</button>
        </div>

      </template>
    </div>
  </UiSheet>
</template>
