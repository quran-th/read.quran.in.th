<script setup lang="ts">
definePageMeta({ bottomNav: true });

useSeoMeta({
  title: "หัวข้อเนื้อหา",
  description:
    "หัวข้อเนื้อหาของอัลกุรอานเพื่อไล่อ่านอายะห์ตามเรื่อง กำลังอยู่ระหว่างการตรวจทานโดยผู้รู้ และจะเปิดให้ใช้เร็ว ๆ นี้",
});
</script>

<template>
  <div class="mx-auto flex min-h-[70dvh] w-full max-w-[640px] md:max-w-3xl flex-col bg-canvas pb-6 font-sans text-fg">
    <header class="px-5 pt-5 md:pt-8">
      <h1 class="text-[22px] font-bold">หัวข้อเนื้อหา</h1>
    </header>

    <section
      aria-labelledby="topics-soon"
      class="mx-5 mt-5 md:mt-6 flex flex-col items-start gap-3 rounded-[18px] bg-surface p-5"
    >
      <UiTagPill>เร็ว ๆ นี้</UiTagPill>
      <h2 id="topics-soon" class="text-lg font-bold">หัวข้อเนื้อหากำลังอยู่ระหว่างตรวจทาน</h2>
      <p class="font-reading text-[16px] leading-[1.75] text-fg-2">
        ชื่อหัวข้อเนื้อหาร่างขึ้นจากชุดข้อมูลสากล แล้วแปลและเรียบเรียงเป็นภาษาไทย
        เราจะเปิดให้ใช้หลังผ่านการตรวจทานโดยผู้รู้เท่านั้น เพื่อให้ทุกหัวข้อที่คุณเห็นเชื่อถือได้
      </p>
      <p class="font-reading text-[16px] leading-[1.75] text-fg-2">
        เมื่อพร้อม คุณจะไล่อ่านอายะห์ตามเรื่อง เช่น ความยำเกรง ความอดทน หรือเรื่องราวของนบี ได้จากหน้านี้
      </p>
      <NuxtLink
        to="/"
        class="mt-1 inline-flex min-h-11 items-center rounded-full bg-fg px-5 text-sm font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        อ่านอัลกุรอาน
      </NuxtLink>
    </section>
  </div>
</template>
