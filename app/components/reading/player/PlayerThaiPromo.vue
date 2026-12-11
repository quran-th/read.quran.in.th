<script setup lang="ts">
/** `switchesSource`: turning it on also switches the text on screen to Al-Mukhtasar */
defineProps<{ switchesSource: boolean }>();
defineEmits<{ enable: []; dismiss: [] }>();
</script>

<template>
  <div role="status" class="rounded-2xl border border-line bg-canvas p-4 text-fg shadow-[0_10px_30px_rgba(17,20,24,0.18)]">
    <p class="flex items-center gap-2 text-sm font-semibold">
      ฟังกุรอานพร้อมสรุปความหมายจากตัฟซีรอัล-มุคตะศ็อร ภาษาไทย
      <span class="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wide text-fg-muted">Beta</span>
    </p>
    <p class="mt-1 text-xs leading-relaxed text-fg-muted">
      ฟังคำอธิบายภาษาไทยต่อจากแต่ละอายะห์<template v-if="switchesSource"> และเปลี่ยนคำแปลเป็นอัล-มุคตะศ็อร</template>
    </p>
    <div class="mt-3 flex items-center gap-2">
      <button
        type="button"
        class="min-h-11 rounded-full bg-fg px-4 text-xs font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        @click="$emit('enable')"
      >
        เปิดเสียงคำอธิบาย
      </button>
      <button
        type="button"
        class="min-h-11 rounded-full px-3 text-xs font-medium text-fg-muted focus-visible:outline-2 focus-visible:outline-accent"
        @click="$emit('dismiss')"
      >
        ไม่ใช่ตอนนี้
      </button>
    </div>
  </div>
</template>
