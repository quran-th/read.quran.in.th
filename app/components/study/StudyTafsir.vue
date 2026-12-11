<script setup lang="ts">
import { translationParts } from "~/composables/useAyahActions";
import type { StudyStatus, StudyTafsir } from "~/composables/useStudyContent";

const props = defineProps<{ tafsir: StudyTafsir | null; status: StudyStatus; idPrefix: string }>();
const emit = defineEmits<{ report: []; retry: [] }>();

const parts = computed(() => translationParts(props.tafsir?.text ?? ""));
const rangeLabel = computed(() => {
  const t = props.tafsir;
  return t && t.from !== t.to ? `${t.from}–${t.to}` : "";
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <div role="radiogroup" aria-label="แหล่งอรรถาธิบาย" class="flex flex-wrap gap-2">
      <button
        type="button"
        role="radio"
        aria-checked="true"
        class="relative h-9 rounded-full bg-fg px-3.5 text-[13px] font-semibold text-canvas before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        อัล-มุคตะศ็อร
      </button>
      <button
        type="button"
        role="radio"
        aria-checked="false"
        disabled
        class="h-9 cursor-not-allowed rounded-full border border-line bg-canvas px-3.5 text-[13px] text-fg-muted"
      >
        ตัฟซีรอิบนุกะษีร (ฉบับย่อ) · เร็ว ๆ นี้
      </button>
    </div>

    <div v-if="status === 'pending' && !tafsir" class="flex flex-col gap-2.5 rounded-2xl bg-surface p-4" aria-busy="true">
      <span class="sr-only">กำลังโหลดอรรถาธิบาย</span>
      <span v-for="w in ['100%', '92%', '96%', '60%']" :key="w" class="h-3.5 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" :style="{ width: w }" />
    </div>

    <div v-else-if="status === 'error'" class="flex flex-col items-start gap-2 rounded-2xl bg-surface p-4">
      <p class="text-sm leading-[1.7] text-fg-2">โหลดอรรถาธิบายไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง</p>
      <button
        type="button"
        class="h-10 rounded-[10px] border border-line bg-canvas px-3 text-[13px] font-semibold text-fg focus-visible:outline-2 focus-visible:outline-accent"
        @click="emit('retry')"
      >
        ลองอีกครั้ง
      </button>
    </div>

    <article v-else-if="tafsir" class="flex flex-col gap-3 rounded-2xl bg-surface p-4">
      <span
        v-if="rangeLabel"
        class="inline-flex self-start rounded-md bg-canvas px-2.5 py-[3px] text-xs font-medium text-fg-2"
      >
        คำอธิบายรวม อายะห์ {{ rangeLabel }}
      </span>
      <p class="font-reading text-[length:var(--thai-size,17px)] leading-[1.75] text-fg">
        <template v-for="(part, index) in parts" :key="index">
          <sup v-if="part.type === 'footnote'" class="px-0.5 text-[11px] font-bold text-accent">{{ part.value }}</sup>
          <template v-else>{{ part.value }}</template>
        </template>
      </p>
      <ol
        v-if="tafsir.footnotes.length"
        class="flex flex-col gap-1 font-reading text-[length:calc(var(--thai-size,17px)*0.82)] leading-[1.7] text-fg-muted"
      >
        <li v-for="fn in tafsir.footnotes" :key="fn.number">
          <span class="font-semibold text-accent">{{ fn.number }}.</span>
          {{ fn.text }}
        </li>
      </ol>
      <StudyTrust :id="`${idPrefix}-tafsir`" source="ตัฟซีร อัล-มุคตะศ็อร (อธิบายความหมายสรุป)" @report="emit('report')">
        คำอธิบายนี้มาจากหนังสือ อัล-มุคตะศ็อร ฟี ตัฟซีร อัลกุรอาน อัลกะรีม ฉบับภาษาไทย ของศูนย์ตัฟซีรเพื่อการศึกษาอัลกุรอาน
        (Tafsir Center for Quranic Studies) ซึ่งเผยแพร่แล้ว เราแสดงตามฉบับที่เผยแพร่ ไม่ได้แปลหรือเรียบเรียงเนื้อหาเอง
        แก้เฉพาะคำสะกดผิดที่ชัดเจน และทุกการแก้มีบันทึกไว้
      </StudyTrust>
    </article>

    <p v-else class="rounded-2xl bg-surface p-4 text-sm leading-[1.7] text-fg-2">ยังไม่มีอรรถาธิบายสำหรับอายะห์นี้</p>
  </div>
</template>
