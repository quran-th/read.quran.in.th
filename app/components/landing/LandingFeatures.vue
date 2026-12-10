<script setup lang="ts">
const features = [
  { t: 'อ่านคู่กับคำอธิบาย', d: 'ตัวบทอาหรับกับคำอธิบายภาษาไทยอยู่ด้วยกันในหน้าเดียว อายะห์ที่อธิบายรวมกันจะแสดงเพียงครั้งเดียว ไม่ต้องอ่านซ้ำ' },
  { t: 'อ่านแบบมุศฮัฟ', d: 'เปิดทีละหน้าเหมือนอ่านจากเล่มจริง 604 หน้า เลือกรูปแบบตัวอักษรที่คุ้นตาได้' },
  { t: 'ฟังทีละอายะห์', d: 'เลือกผู้อ่านที่ชอบ อายะห์ที่กำลังฟังจะถูกไฮไลต์ และหน้าจอเลื่อนตามให้เอง วนซ้ำเพื่อท่องจำได้' },
  { t: 'ฟังคำอธิบายภาษาไทย', d: 'เปิดเสียงอธิบายต่อท้ายแต่ละอายะห์ ฟังระหว่างเดินทางหรือทำงานบ้านได้โดยไม่ต้องมองจอ' },
  { t: 'คลังของฉัน', d: 'คั่นหน้าไว้ แล้วกลับมาอ่านต่อตรงที่ค้างไว้ ทั้งบนโทรศัพท์และคอมพิวเตอร์' },
  { t: 'ค้นหาและไปที่', d: 'พิมพ์ชื่อซูเราะห์ หรือเลขอายะห์อย่าง 2:255 เพื่อไปยังจุดที่ต้องการทันที' },
]
</script>

<template>
  <section aria-label="สิ่งที่ทำได้" class="mx-auto max-w-[1200px] px-6 pb-8 pt-16 md:pt-[88px]">
    <h2 class="m-0 text-3xl font-bold tracking-[-0.01em] md:text-4xl">อ่านได้สบาย ทุกที่ที่คุณอยู่</h2>
    <p class="m-0 mt-2.5 max-w-[620px] font-reading text-[17px] leading-[1.7] text-fg-muted">เปิดอ่านได้ทันทีบนเว็บ ทั้งบนโทรศัพท์และคอมพิวเตอร์</p>
    <div class="mt-9 grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
      <article v-for="(f, i) in features" :key="f.t" class="flex min-h-[170px] flex-col gap-2.5 rounded-[20px] bg-surface p-6">
        <UiSurahBadge :number="i + 1" />
        <h3 class="m-0 mt-1 text-[19px] font-bold">{{ f.t }}</h3>
        <p class="m-0 font-reading text-base leading-[1.7] text-fg-2">{{ f.d }}</p>
      </article>
    </div>
  </section>
</template>
