<script setup lang="ts">
const props = defineProps<{
  lead: string;
  leadClass: string;
  reciter: string;
}>();

const DWELL_MS = 3500;
// UiMarquee's pass is 2s + slide at 30px/s + 2s + 0.3s fade out and in; keep in step with UiMarquee.vue
const MARQUEE_BASE_MS = 4600;
const MARQUEE_PX_S = 30;

const shown = ref<"lead" | "reciter">("lead");
const current = computed(() => (props.reciter && shown.value === "reciter" ? "reciter" : "lead"));
const screenReaderText = computed(() => (props.reciter ? `${props.lead} · ${props.reciter}` : props.lead));
const stage = ref<HTMLElement | null>(null);

let timer: ReturnType<typeof setTimeout> | undefined;

function stop() {
  clearTimeout(timer);
  timer = undefined;
}

// An item wider than the slot stays until its marquee pass has finished
function dwellMs(): number {
  const box = stage.value?.querySelector<HTMLElement>(".ui-marquee");
  const content = box?.firstElementChild as HTMLElement | null | undefined;
  if (!box || !content) return DWELL_MS;
  const overflow = Math.max(0, Math.ceil(content.scrollWidth - box.clientWidth));
  if (overflow === 0) return DWELL_MS;
  return Math.max(DWELL_MS, MARQUEE_BASE_MS + (overflow / MARQUEE_PX_S) * 1000);
}

async function schedule() {
  stop();
  if (!props.reciter || document.visibilityState === "hidden") return;
  await nextTick();
  stop();
  timer = setTimeout(() => {
    shown.value = current.value === "lead" ? "reciter" : "lead";
    schedule();
  }, dwellMs());
}

function onVisibility() {
  if (document.visibilityState === "hidden") stop();
  else schedule();
}

watch(
  () => props.lead,
  () => {
    shown.value = "lead";
    schedule();
  },
);
watch(() => props.reciter, schedule);

onMounted(() => {
  document.addEventListener("visibilitychange", onVisibility);
  schedule();
});

onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", onVisibility);
  stop();
});
</script>

<template>
  <span class="relative block h-[1.4em] min-w-0 overflow-hidden">
    <span class="sr-only">{{ screenReaderText }}</span>
    <span ref="stage" class="block" aria-hidden="true">
      <Transition
        enter-active-class="transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)]"
        leave-active-class="absolute inset-x-0 top-0 transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)]"
        enter-from-class="translate-y-full opacity-0 motion-reduce:translate-y-0"
        leave-to-class="-translate-y-full opacity-0 motion-reduce:translate-y-0"
      >
        <span v-if="current === 'lead'" key="lead" class="block min-w-0">
          <UiMarquee :class="leadClass">{{ lead }}</UiMarquee>
        </span>
        <span v-else key="reciter" class="block min-w-0">
          <UiMarquee>{{ reciter }}</UiMarquee>
        </span>
      </Transition>
    </span>
  </span>
</template>
