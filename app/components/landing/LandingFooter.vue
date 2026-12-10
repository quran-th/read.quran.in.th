<template>
  <footer class="border-t border-hairline">
    <div class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-4 px-6 pb-10 pt-7 text-sm text-fg-muted">
      <span class="flex items-center gap-2 font-semibold text-fg"><UiLogo :size="20" />read.quran.in.th</span>
      <nav aria-label="ลิงก์ท้ายหน้า" class="flex flex-1 flex-wrap gap-x-6">
        <NuxtLink to="/" class="inline-flex min-h-11 items-center">ซูเราะห์</NuxtLink>
        <NuxtLink to="/topics" class="inline-flex min-h-11 items-center">หัวข้อเนื้อหา</NuxtLink>
        <a href="https://listen.quran.in.th" class="inline-flex min-h-11 items-center">ฟังเสียงอ่าน · listen.quran.in.th</a>
      </nav>
    </div>
  </footer>
</template>
