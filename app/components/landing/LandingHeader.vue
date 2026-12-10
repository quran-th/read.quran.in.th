<template>
  <header class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-7 gap-y-3 px-6 py-[18px]">
    <NuxtLink to="/" class="flex h-11 items-center gap-2.5 text-lg font-bold focus-visible:outline-2 focus-visible:outline-accent">
      <UiLogo :size="26" />
      อัลกุรอานแปลไทย
    </NuxtLink>
    <nav aria-label="เมนูหลัก" class="order-last flex w-full flex-wrap gap-x-6 text-[15px] text-fg-2 md:order-none md:w-auto md:flex-1">
      <NuxtLink to="/" class="inline-flex min-h-11 items-center">ซูเราะห์</NuxtLink>
      <NuxtLink to="/page/1" class="inline-flex min-h-11 items-center">มุศฮัฟ</NuxtLink>
      <NuxtLink to="/search" class="inline-flex min-h-11 items-center">ค้นหา</NuxtLink>
      <NuxtLink to="/topics" class="inline-flex min-h-11 items-center">หัวข้อเนื้อหา</NuxtLink>
    </nav>
    <div class="ml-auto flex gap-2.5 md:ml-0">
      <NuxtLink to="/library" class="flex h-11 items-center rounded-full border border-line px-[18px] text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">คลังของฉัน</NuxtLink>
      <NuxtLink to="/" class="flex h-11 items-center rounded-full bg-fg px-5 text-sm font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">เริ่มอ่าน</NuxtLink>
    </div>
  </header>
</template>
