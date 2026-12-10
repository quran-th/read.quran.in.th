<script setup lang="ts">
const sources = [
  { k: 'ตัวบทอาหรับ', t: 'ศูนย์กษัตริย์ฟะฮัดเพื่อการพิมพ์อัลกุรอาน', d: 'และอักษรอุษมานีย์ QPC Hafs' },
  { k: 'อรรถาธิบาย', t: 'ตัฟซีร อัล-มุคตะศ็อร ฉบับภาษาไทย', d: 'แสดงตามต้นฉบับ' },
  { k: 'เสียงอ่าน', t: 'เลือกผู้อ่านได้', d: 'ฟังทีละอายะห์ ต่อเนื่องทั้งหน้า' },
  { k: 'พบข้อผิดพลาด', t: 'กด “รายงาน” ใต้อายะห์', d: 'ทีมงานจะตรวจสอบให้' },
]
</script>

<template>
  <section aria-label="แหล่งที่มา" class="mx-auto max-w-[1200px] px-6 pb-[72px] pt-10">
    <h2 class="m-0 text-[30px] font-bold">แหล่งที่มา</h2>
    <div class="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-x-8">
      <div v-for="s in sources" :key="s.k" class="flex flex-col gap-1 border-t border-fg py-[18px]">
        <span class="text-[13px] text-fg-muted">{{ s.k }}</span>
        <span class="text-base font-semibold">{{ s.t }}</span>
        <span class="font-reading text-[15px] text-fg-muted">{{ s.d }}</span>
      </div>
    </div>
  </section>
</template>
