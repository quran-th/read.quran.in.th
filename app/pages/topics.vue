<script setup lang="ts">
definePageMeta({ bottomNav: true });

const { load, status } = useTopicIndex();
// Crawlers need the index in the HTML; in the app the page shows at once and TopicIndex fills in from its skeleton
await Promise.all([useSurahs(), import.meta.server ? load() : undefined]);
// The page is ISR-cached for an hour: a failed fetch must not be cached as an empty index for crawlers
if (import.meta.server && status.value === "error") {
  throw createError({ statusCode: 503, statusMessage: "Service unavailable", fatal: true });
}

useSeoMeta({
  title: "หัวข้อเนื้อหา",
  description:
    "สารบัญหัวข้ออัลกุรอานพร้อมลิงก์ไปยังอายะฮ์ที่เกี่ยวข้อง หัวข้อเรียบเรียงโดยทีมโครงการ ส่วนช่วงอายะฮ์อ้างอิงจาก Quranic Universal Library (QUL)",
});
</script>

<template>
  <div class="mx-auto flex w-full max-w-[640px] flex-col md:max-w-3xl lg:max-w-[1200px] lg:px-3 bg-canvas pb-6 font-sans text-fg">
    <header class="px-5 pt-5 pb-4 md:pt-8">
      <h1 class="text-[22px] font-bold">หัวข้อเนื้อหา</h1>
      <p class="mt-1 text-sm text-fg-muted">เลือกหัวข้อเพื่อไปอ่านอายะห์กลุ่มนั้น</p>
    </header>
    <TopicsTopicIndex class="px-5" />
  </div>
</template>
