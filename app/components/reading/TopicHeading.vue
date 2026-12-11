<script setup lang="ts">
import type { AyahTopic } from "~/composables/useAyahTopics";

const props = defineProps<{
  topic: AyahTopic;
  noteTh: string;
  sourceUrl: string;
  sourcePublisher: string;
}>();

const draft = computed(() => props.topic.status !== "reviewed");
const noteOpen = ref(false);
const noteId = useId();
</script>

<template>
  <div class="px-3 pt-8 pb-0.5">
    <h2 class="text-[17px] leading-snug font-semibold text-balance text-fg md:text-lg">{{ topic.th }}</h2>
    <div class="mt-1.5 flex items-center gap-2 text-xs text-fg-muted">
      <span class="tabular-nums">อายะห์ {{ topic.from === topic.to ? topic.from : `${topic.from}–${topic.to}` }}</span>
      <!-- Unreviewed AI titles carry an info icon; the note and the range credit open under the row, so the icon never moves -->
      <button
        v-if="draft"
        type="button"
        title="ร่างโดย AI · ยังไม่ตรวจทาน"
        :aria-expanded="noteOpen"
        :aria-controls="noteId"
        class="-m-2.5 inline-flex size-9 items-center justify-center rounded-full hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        :class="noteOpen ? 'text-fg' : 'text-fg-subtle'"
        @click="noteOpen = !noteOpen"
      >
        <span class="sr-only">ร่างโดย AI · ยังไม่ตรวจทาน</span>
        <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" stroke-linecap="round" />
        </svg>
      </button>
    </div>
    <p v-if="draft" v-show="noteOpen" :id="noteId" class="mt-2.5 w-full rounded-xl bg-surface px-3 py-2.5 text-xs leading-relaxed text-fg-2">
      {{ noteTh }}
      <template v-if="sourceUrl">
        ข้อมูลต้นฉบับภาษาอังกฤษจาก
        <a :href="sourceUrl" target="_blank" rel="noopener" class="font-medium text-accent underline-offset-2 hover:underline">{{ sourcePublisher }}</a>
      </template>
    </p>
  </div>
</template>
