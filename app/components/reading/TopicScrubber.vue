<script setup lang="ts">
import type { AyahTopic } from "~/composables/useAyahTopics";

/** Phones: a stack of lines, one per topic, that comes in on a fast scroll. Hold and slide to pick a topic, tap for the list */
const props = defineProps<{
  surah: number;
  topics: AyahTopic[];
  /** The ayah at the top of the screen */
  ayah: number | null;
}>();

const emit = defineEmits<{ jump: [ayah: number, replace?: boolean] }>();

const { total: bottomStack } = useBottomStack();

const HINT_KEY = "reader:topic-lines-hint";
const HOLD_MS = 220;
const SHOW_MS = 3000;
const LABEL_MS = 1400;
const HINT_MS = 4500;
const BACK_MS = 6000;
// A long surah shows only the lines around the reader's place
const MAX_LINES = 17;
const CANCEL_PX = 90;
// Shares of the screen height: where the list starts moving by itself, and how close to the edge a thumb gets
const DRIFT_ZONE = 0.32;
const EDGE_REACH = 0.12;
const DRIFT_MIN = 2.5;
const DRIFT_MAX = 20;

const here = computed(() => {
  const ayah = props.ayah ?? 1;
  return Math.max(0, props.topics.findLastIndex((t) => t.from <= ayah));
});
const range = (t: AyahTopic) => `อายะห์ ${t.from === t.to ? t.from : `${t.from}–${t.to}`}`;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// ─── Coming in and fading out ────────────────────────────────────────────────
const shown = ref(false);
const bubble = ref<"topic" | "hint" | null>(null);
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let bubbleTimer: ReturnType<typeof setTimeout> | undefined;

function show(ms: number) {
  shown.value = true;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (!holding.value) shown.value = false; }, ms);
}

function onBubbleEnd() {
  const explain = bubble.value === "topic" && !localStorage.getItem(HINT_KEY);
  bubble.value = explain ? "hint" : null;
  if (!explain) return;
  localStorage.setItem(HINT_KEY, "1");
  show(HINT_MS + 500);
  bubbleTimer = setTimeout(onBubbleEnd, HINT_MS);
}

useTravelScroll(() => {
  if (holding.value || listOpen.value) return;
  show(SHOW_MS);
  bubble.value = "topic";
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(onBubbleEnd, LABEL_MS);
});

// ─── Hold and slide ──────────────────────────────────────────────────────────
const holding = ref(false);
const cancelling = ref(false);
/** Where the slide has got to, in topics; fractions carry slow movement */
const position = ref(0);
const picked = computed(() => (holding.value ? Math.round(position.value) : here.value));
watch(picked, () => { if (holding.value) navigator.vibrate?.(8); });

let press: { id: number; x: number; y: number; lastY: number; timer: ReturnType<typeof setTimeout> } | null = null;
let edgeTimer: ReturnType<typeof setInterval> | undefined;
let heldAt = 0;
let pxPerTopic = 20;

const last = computed(() => props.topics.length - 1);

function onDown(e: PointerEvent) {
  if (e.button || press) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, lastY: e.clientY, timer: setTimeout(startHold, HOLD_MS) };
}

function startHold() {
  if (!press || holding.value) return;
  clearTimeout(press.timer);
  clearTimeout(bubbleTimer);
  bubble.value = null;
  localStorage.setItem(HINT_KEY, "1");
  pxPerTopic = clamp((window.innerHeight * 0.72) / props.topics.length, 20, 46);
  position.value = here.value;
  holding.value = true;
  let at = performance.now();
  edgeTimer = setInterval(() => {
    const now = performance.now();
    position.value = clamp(position.value + (driftSpeed() * (now - at)) / 1000, 0, last.value);
    at = now;
  }, 30);
}

/**
 * Topics per second the list moves by itself. A long surah has more topics than one slide can reach, so it keeps
 * going while the finger rests in the outer part of the screen, faster further out. Where the finger can still
 * reach every topic left, it stays still and the finger alone decides.
 */
function driftSpeed(): number {
  if (!press || cancelling.value) return 0;
  const height = window.innerHeight;
  const down = press.lastY > height / 2;
  const fromEdge = down ? height - press.lastY : press.lastY;
  const room = Math.max(0, fromEdge - height * EDGE_REACH);
  const topicsLeft = down ? last.value - position.value : position.value;
  const depth = clamp((height * DRIFT_ZONE - fromEdge) / (height * (DRIFT_ZONE - EDGE_REACH)), 0, 1);
  if (!depth || topicsLeft * pxPerTopic <= room) return 0;
  return (down ? 1 : -1) * (DRIFT_MIN + (DRIFT_MAX - DRIFT_MIN) * depth ** 2);
}

function onMove(e: PointerEvent) {
  if (!press || e.pointerId !== press.id) return;
  if (!holding.value) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) return;
    startHold();
  }
  position.value = clamp(position.value + (e.clientY - press.lastY) / pxPerTopic, 0, last.value);
  press.lastY = e.clientY;
  cancelling.value = e.clientX - press.x < -CANCEL_PX;
}

function endHold(e: PointerEvent, commit: boolean) {
  if (!press || e.pointerId !== press.id) return;
  clearTimeout(press.timer);
  clearInterval(edgeTimer);
  press = null;
  if (!holding.value) return;
  const target = picked.value;
  const go = commit && !cancelling.value && target !== here.value;
  holding.value = false;
  cancelling.value = false;
  heldAt = Date.now();
  show(1200);
  if (go) {
    jump(props.topics[target]!.from);
  }
}

// The lines stand in for the browser's own scroll bar, which sits on the same edge
useHead({ htmlAttrs: { class: computed(() => (shown.value || holding.value ? "topic-lines-on" : "")) } });

// ─── The list, for a tap ─────────────────────────────────────────────────────
const listOpen = ref(false);
function onTap() {
  // The click that ends a hold is not a tap
  if (Date.now() - heldAt < 350) return;
  bubble.value = null;
  listOpen.value = true;
}
function onListNavigate(path: string) {
  listOpen.value = false;
  jump(Number(path.split("/")[2] ?? 1));
}

// ─── After a jump ────────────────────────────────────────────────────────────
const backTo = ref<number | null>(null);
let backTimer: ReturnType<typeof setTimeout> | undefined;
let landing: number | null = null;

function jump(target: number) {
  landing = target;
  backTo.value = props.ayah ?? 1;
  clearTimeout(backTimer);
  backTimer = setTimeout(() => { backTo.value = null; }, BACK_MS);
  emit("jump", target);
}
function goBack() {
  const ayah = backTo.value;
  backTo.value = null;
  landing = null;
  if (ayah) emit("jump", ayah, true);
}

// The heading lights up once the page has arrived at it
watch(() => props.ayah, (ayah) => {
  if (landing === null || ayah !== landing) return;
  landing = null;
  document.querySelector(`[data-ayah-heading="${ayah}"]`)?.animate(
    [{ backgroundColor: "var(--color-accent-tint)" }, { backgroundColor: "var(--color-accent-tint)", offset: 0.45 }, { backgroundColor: "transparent" }],
    { duration: 1600, easing: "ease-out" },
  );
});

// ─── Drawing ─────────────────────────────────────────────────────────────────
const lineCount = computed(() => Math.min(props.topics.length, MAX_LINES));
const gap = computed(() => (holding.value ? 15 : 10));
const firstLine = computed(() => clamp(picked.value - Math.floor(lineCount.value / 2), 0, props.topics.length - lineCount.value));
const lineY = (i: number) => (i - firstLine.value - (lineCount.value - 1) / 2) * gap.value;
const lines = computed(() =>
  Array.from({ length: lineCount.value }, (_, k) => {
    const i = firstLine.value + k;
    const more = (k === 0 && i > 0) || (k === lineCount.value - 1 && i < last.value);
    return { i, y: lineY(i), distance: Math.abs(i - picked.value), more };
  }),
);

// The list lines up with the marked line, so the two read as one
const wheel = ref<HTMLElement | null>(null);
const wheelY = ref(0);
watch([picked, holding], async () => {
  if (!holding.value) return;
  await nextTick();
  const row = wheel.value?.children[picked.value] as HTMLElement | undefined;
  if (row) wheelY.value = window.innerHeight / 2 + lineY(picked.value) - row.offsetTop - row.offsetHeight / 2;
}, { flush: "post" });

onBeforeUnmount(() => {
  clearTimeout(hideTimer);
  clearTimeout(bubbleTimer);
  clearTimeout(backTimer);
  clearTimeout(press?.timer);
  clearInterval(edgeTimer);
});
</script>

<template>
  <div>
    <!-- While held it covers the whole screen, top bar and player included -->
    <div class="pointer-events-none fixed inset-0 font-sans" :class="holding ? 'z-[90]' : 'z-20'">
      <Transition
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
        enter-active-class="transition-opacity duration-200"
        leave-active-class="transition-opacity duration-200"
      >
        <div v-if="holding" class="absolute inset-0 overflow-hidden bg-canvas" aria-hidden="true">
          <ol
            ref="wheel"
            class="absolute top-0 right-[74px] left-6 transition-[translate,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            :class="cancelling && 'opacity-35'"
            :style="{ translate: `0 ${wheelY}px` }"
          >
            <li
              v-for="(topic, i) in topics"
              :key="topic.from"
              v-memo="[Math.min(2, Math.abs(i - picked))]"
              class="origin-left py-[9px] text-[19px] leading-[1.38] font-semibold text-pretty text-fg transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
              :class="i === picked ? '' : Math.abs(i - picked) === 1 ? 'scale-80 opacity-55' : 'scale-80 opacity-35'"
            >
              <span class="block text-sm font-medium tabular-nums" :class="i === picked ? 'text-accent' : 'text-fg-muted'">{{ range(topic) }}</span>
              <ThaiText :text="topic.th" />
            </li>
          </ol>
          <div class="absolute inset-x-0 top-0 h-[calc(7rem+env(safe-area-inset-top))] bg-linear-to-b from-canvas from-55% to-transparent" />
          <div class="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-canvas to-transparent" />
          <p
            class="absolute top-[calc(0.875rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-[13px] font-medium whitespace-nowrap"
            :class="cancelling ? 'bg-fg text-canvas' : 'bg-surface-2 text-fg'"
          >
            {{ cancelling ? "ปล่อยเพื่อยกเลิก" : "ปล่อยเพื่อไปหัวข้อนี้ · เลื่อนซ้ายเพื่อยกเลิก" }}
          </p>
        </div>
      </Transition>

      <div
        class="absolute top-1/2 right-[5px] transition-opacity duration-[250ms]"
        :class="shown || holding ? 'opacity-100' : 'opacity-0'"
        aria-hidden="true"
      >
        <span
          v-for="line in lines"
          :key="line.i"
          class="absolute right-0 rounded-full transition-[translate,width,background-color,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
          :class="[
            holding && line.distance === 0 ? '-top-0.5 h-1' : '-top-px h-0.5',
            line.distance === 0 ? 'bg-accent' : 'bg-fg-muted',
            line.distance === 0 ? (holding ? 'w-[34px]' : 'w-5') : line.distance === 1 ? (holding ? 'w-5' : 'w-[13px]') : 'w-2.5',
            line.distance === 0 ? '' : line.more ? 'opacity-25' : 'opacity-60',
          ]"
          :style="{ translate: `0 ${line.y}px` }"
        />
      </div>

      <Transition
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
        enter-active-class="transition-opacity duration-200"
        leave-active-class="transition-opacity duration-200"
      >
        <div
          v-if="bubble && !holding"
          class="absolute top-1/2 right-10 w-max max-w-[250px] rounded-[14px] bg-fg px-3.5 py-2.5 text-[13.5px] leading-normal text-canvas after:absolute after:top-1/2 after:-right-1 after:size-[11px] after:-translate-y-1/2 after:rotate-45 after:rounded-[2px] after:bg-fg"
          :style="{ translate: `0 calc(-50% + ${lineY(picked)}px)` }"
          aria-hidden="true"
        >
          <template v-if="bubble === 'hint'">กดค้างที่แถบนี้แล้วเลื่อนขึ้นลง เพื่อไปยังหัวข้ออื่น</template>
          <template v-else>
            <span class="block text-xs tabular-nums opacity-70">{{ range(topics[picked]!) }}</span>
            <ThaiText :text="topics[picked]!.th" />
          </template>
        </div>
      </Transition>

      <!-- Out of the tab order: the contents menu has the same topics, always on screen -->
      <button
        type="button"
        tabindex="-1"
        aria-label="หัวข้อในซูเราะห์"
        class="absolute top-1/2 right-0 w-12 -translate-y-1/2 touch-none outline-none select-none [-webkit-touch-callout:none]"
        :class="shown || holding ? 'pointer-events-auto' : 'invisible'"
        :style="{ height: `${lineCount * 10 + 24}px` }"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="endHold($event, true)"
        @pointercancel="endHold($event, false)"
        @contextmenu.prevent
        @click="onTap"
      />
    </div>

    <Transition
      enter-from-class="translate-y-6 opacity-0"
      leave-to-class="translate-y-6 opacity-0"
      enter-active-class="transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity"
      leave-active-class="transition-[translate,opacity] duration-200 ease-in motion-reduce:transition-opacity"
    >
      <button
        v-if="backTo"
        type="button"
        class="fixed inset-x-0 z-20 mx-auto h-11 w-max rounded-full bg-fg px-5 font-sans text-sm font-semibold text-canvas shadow-[0_8px_24px_rgba(0,0,0,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        :style="{ bottom: bottomStack ? `${bottomStack + 12}px` : 'calc(1.25rem + env(safe-area-inset-bottom))' }"
        @click="goBack"
      >
        กลับไปที่เดิม
      </button>
    </Transition>

    <UiSheet v-model:open="listOpen" title="หัวข้อในซูเราะห์">
      <TopicsSurahTopicList
        phone
        :surah="surah"
        :topics="topics"
        :current-ayah="ayah"
        class="-mx-3 max-h-[62dvh] overflow-y-auto overscroll-contain"
        @navigate="onListNavigate"
      />
    </UiSheet>
  </div>
</template>

<style>
html.topic-lines-on {
  scrollbar-width: none;
}
html.topic-lines-on::-webkit-scrollbar {
  display: none;
}
</style>
