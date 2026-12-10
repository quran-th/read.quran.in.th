<script setup lang="ts">
import { useStudyNote } from "~/composables/useStudyNote";

const props = defineProps<{ verseKey: string; idPrefix: string }>();

const MAX_LENGTH = 2000;
const { text, saved, storageFailed, update, clear } = useStudyNote(() => props.verseKey);
const fieldId = computed(() => `${props.idPrefix}-note`);
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="fieldId" class="text-sm font-bold text-fg">สิ่งที่ฉันได้ใคร่ครวญจากอายะห์นี้</label>
    <textarea
      :id="fieldId"
      :value="text"
      :maxlength="MAX_LENGTH"
      :aria-describedby="`${fieldId}-hint`"
      placeholder="เขียนบันทึกสั้น ๆ …"
      class="h-44 resize-none rounded-[14px] border border-line bg-canvas px-3.5 py-3 font-reading text-[length:var(--thai-size,17px)] leading-[1.7] text-fg placeholder:text-fg-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/30"
      @input="update(($event.target as HTMLTextAreaElement).value)"
    />
    <div class="flex min-h-11 items-center gap-2 text-xs text-fg-muted">
      <p :id="`${fieldId}-hint`" class="flex flex-1 items-center gap-1.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        <span v-if="storageFailed">บันทึกในอุปกรณ์นี้ไม่ได้ ข้อความจะหายเมื่อปิด</span>
        <span v-else>เก็บไว้ในอุปกรณ์นี้เท่านั้น</span>
      </p>
      <span class="tabular-nums" aria-live="off">{{ text.length.toLocaleString() }}/{{ MAX_LENGTH.toLocaleString() }}</span>
      <span class="sr-only" aria-live="polite">{{ text && saved && !storageFailed ? "บันทึกแล้ว" : "" }}</span>
      <button
        v-if="text"
        type="button"
        class="relative h-9 rounded-lg px-2.5 text-[13px] font-medium text-fg-muted before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
        @click="clear"
      >
        ล้าง
      </button>
    </div>
  </div>
</template>
