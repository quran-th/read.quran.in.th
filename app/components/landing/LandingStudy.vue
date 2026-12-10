<script setup lang="ts">
const layers = [
  { t: 'อรรถาธิบาย', d: 'ความหมายโดยสรุปและบทเรียนจากอายะห์' },
  { t: 'อายะห์ที่เกี่ยวข้อง', d: 'อายะห์ที่อธิบายกัน แยกจากอายะห์ที่มีถ้อยคำคล้ายกันอย่างชัดเจน' },
  { t: 'อัสบาบุนนุซูล', d: 'เฉพาะรายงานที่ผ่านการตรวจสถานะแล้ว และบอกตรง ๆ เมื่อไม่มี' },
  { t: 'หัวข้อเนื้อหา', d: 'ช่วงอายะห์ตามเนื้อหา และหัวข้อที่เปิดดูข้ามซูเราะห์ได้' },
  { t: 'บันทึก', d: 'จดความคิดของคุณไว้ใต้อายะห์ เก็บไว้ในเครื่องของคุณเท่านั้น' },
]
</script>

<template>
  <section aria-label="ศึกษาเชิงลึก" class="px-6 py-10 md:py-14">
    <div class="mx-auto flex max-w-[1200px] flex-wrap gap-x-12 gap-y-8 rounded-[32px] bg-surface p-6 sm:p-10 md:p-14">
      <div class="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
        <span class="text-sm font-semibold text-accent">ศึกษาเชิงลึก</span>
        <h2 class="m-0 text-3xl font-bold leading-[1.3] tracking-[-0.01em] md:text-[38px]">อยากรู้ให้ลึกกว่าคำแปล<br>เรากำลังเตรียมไว้ให้</h2>
        <p class="m-0 font-reading text-[17px] leading-[1.75] text-fg-2">
          ใต้แต่ละอายะห์จะมีปุ่ม “ศึกษา” ให้เปิดดูเพิ่มเมื่อพร้อม ทุกรายการจะบอกที่มา และเผยแพร่หลังผ่านการตรวจแล้วเท่านั้น
        </p>
      </div>
      <ul class="m-0 flex min-w-0 flex-[1_1_380px] list-none flex-col p-0">
        <li v-for="(l, i) in layers" :key="l.t" class="flex gap-3.5 border-t border-line py-4">
          <span class="w-[22px] pt-0.5 text-[13px] font-semibold tabular-nums text-accent">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="flex flex-1 flex-col gap-0.5">
            <span class="flex flex-wrap items-center gap-2 text-base font-semibold">
              {{ l.t }}
              <span class="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-fg-muted">เร็ว ๆ นี้</span>
            </span>
            <span class="font-reading text-[15px] leading-[1.6] text-fg-muted">{{ l.d }}</span>
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>
