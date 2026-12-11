<script setup lang="ts">
import type { AyahTopic } from "~/composables/useAyahTopics";

const props = defineProps<{
  surah: number;
  /** The reader's own copy for the surah being read, so it is never fetched twice */
  topics?: AyahTopic[];
  /** The reader's place, given only for the surah being read */
  currentAyah?: number | null;
  /** Phone sizes: taller rows and larger titles */
  phone?: boolean;
}>();
const emit = defineEmits<{ navigate: [path: string] }>();

const { cache, status, load } = useSurahTopics();
const preset = computed(() => (props.topics?.length ? props.topics : null));
const list = computed(() => preset.value ?? cache.value[props.surah] ?? null);
const state = computed(() => (list.value ? "ready" : status.value[props.surah] === "error" ? "error" : "pending"));

watch(
  () => props.surah,
  (surah) => {
    if (!preset.value) void load(surah);
  },
  { immediate: true },
);

const isHere = (t: AyahTopic) => !!props.currentAyah && props.currentAyah >= t.from && props.currentAyah <= t.to;

// The reader's topic is brought into view once, when the list first shows; later updates only move the highlight
const box = ref<HTMLElement | null>(null);
watch(
  state,
  async (s) => {
    if (s !== "ready" || !import.meta.client) return;
    await nextTick();
    const el = box.value;
    const here = el?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!el || !here) return;
    const top = here.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    el.scrollTop = Math.max(0, top - el.clientHeight / 3);
  },
  { immediate: true, flush: "post" },
);

const pathOf = (t: AyahTopic) => (t.from === 1 ? `/${props.surah}` : `/${props.surah}/${t.from}`);
const range = (t: AyahTopic) => (t.from === t.to ? t.from : `${t.from}–${t.to}`);
</script>

<template>
  <div ref="box" aria-live="polite">
    <ol v-if="state === 'ready' && list?.length" class="flex flex-col gap-0.5">
      <li v-for="t in list" :key="t.from">
        <NuxtLink
          :to="pathOf(t)"
          :aria-current="isHere(t) ? 'location' : undefined"
          class="flex flex-col justify-center transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent active:bg-surface"
          :class="[phone ? 'min-h-12 rounded-xl px-3 py-2' : 'min-h-11 rounded-[10px] px-2.5 py-1.5', isHere(t) && 'bg-surface']"
          @click="emit('navigate', pathOf(t))"
        >
          <span class="leading-snug" :class="[phone ? 'text-[15px]' : 'line-clamp-2 text-[13px]', isHere(t) ? 'font-semibold text-accent' : 'text-fg']"><ThaiText :text="t.th" /></span>
          <span class="mt-0.5 tabular-nums text-fg-muted" :class="phone ? 'text-xs' : 'text-[11px]'">อายะห์ {{ range(t) }}</span>
        </NuxtLink>
      </li>
    </ol>
    <p v-else-if="state === 'ready'" class="px-2.5 py-6 text-center text-sm text-fg-muted">ยังไม่มีหัวข้อสำหรับซูเราะห์นี้</p>
    <div v-else-if="state === 'error'" class="flex flex-col items-center gap-2 px-2.5 py-6 text-center text-sm text-fg-muted">
      <p>โหลดหัวข้อไม่สำเร็จ</p>
      <button
        type="button"
        class="min-h-11 rounded-full px-4 text-sm font-medium text-accent hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
        @click="load(surah)"
      >
        ลองอีกครั้ง
      </button>
    </div>
    <div v-else class="flex flex-col gap-0.5" aria-busy="true">
      <span class="sr-only">กำลังโหลดหัวข้อ</span>
      <div v-for="n in 6" :key="n" class="flex flex-col justify-center gap-1.5" :class="phone ? 'min-h-12 px-3 py-2' : 'min-h-11 px-2.5 py-1.5'" aria-hidden="true">
        <span class="h-3 animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none" :style="{ width: `${88 - ((n * 17) % 40)}%` }" />
        <span class="h-2.5 w-14 animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none" />
      </div>
    </div>
  </div>
</template>
