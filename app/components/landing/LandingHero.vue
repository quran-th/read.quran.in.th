<script setup lang="ts">
import type { QuranWord } from '~/types/quran'

export interface LandingVerse {
  content: string
  words?: QuranWord[]
  translation: string
}

defineProps<{ sample: LandingVerse | null }>()
</script>

<template>
  <section aria-label="แนะนำ" class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-14 gap-y-12 px-6 pb-16 pt-10 md:pb-[72px] md:pt-14">
    <div class="flex min-w-0 flex-[1_1_460px] flex-col gap-[22px]">
      <div dir="rtl" lang="ar" class="text-left font-arabic text-[26px] leading-[1.8] text-accent">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
      <h1 class="m-0 text-[40px] font-bold leading-[1.2] tracking-[-0.02em] md:text-[56px]">
        อ่านอัลกุรอาน<br>เข้าใจทุกอายะห์<br>เป็นภาษาไทย
      </h1>
      <p class="m-0 max-w-[540px] font-reading text-[19px] leading-[1.75] text-fg-2">
        อ่านตัวบทอาหรับคู่กับคำอธิบายภาษาไทย ฟังเสียงอ่านทีละอายะห์ แล้วค่อย ๆ เข้าใจไปพร้อมกัน ที่ไหน เมื่อไหร่ก็ได้
      </p>
      <div class="mt-1 flex flex-wrap gap-3">
        <NuxtLink to="/" class="flex h-[52px] items-center gap-2 rounded-full bg-fg px-[26px] text-base font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          เริ่มอ่าน
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </NuxtLink>
        <NuxtLink to="/page/1" class="flex h-[52px] items-center rounded-full border border-line px-[22px] text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">อ่านแบบมุศฮัฟ</NuxtLink>
      </div>
      <form action="/search" method="get" role="search" class="flex h-[50px] max-w-[460px] items-center gap-2.5 rounded-[14px] bg-surface-2 px-4 text-[15px] focus-within:outline-2 focus-within:outline-accent">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" class="shrink-0 text-fg-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" name="q" aria-label="ค้นหา" enterkeyhint="search" autocomplete="off" placeholder="ค้นหาซูเราะห์ หรือพิมพ์ 2:255" class="h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-muted [&::-webkit-search-cancel-button]:hidden">
      </form>
    </div>

    <div role="img" aria-label="ตัวอย่างหน้าอ่านและเครื่องเล่นเสียง" class="flex min-w-0 max-w-[520px] flex-[1_1_420px] flex-col gap-3.5 rounded-[28px] bg-surface p-4 sm:p-6">
      <div class="flex items-center justify-between text-[13px] text-fg-muted">
        <span><b class="font-semibold text-fg">อัล-บะเกาะเราะฮ์</b> · วัวตัวหนึ่ง</span>
        <span>หน้า 2</span>
      </div>
      <article class="flex flex-col gap-2.5 rounded-[20px] bg-canvas p-5 shadow-[0_1px_3px_rgba(17,20,24,0.06),0_12px_32px_rgba(17,20,24,0.06)] dark:bg-surface-2">
        <div class="flex items-center gap-2">
          <span class="flex h-7 items-center rounded-full border border-line px-2.5 text-[13px] font-semibold">2:2</span>
          <span class="text-xs font-semibold text-accent">กำลังฟัง</span>
        </div>
        <QuranHafsAyah
          :words="sample?.words"
          :fallback="sample?.content ?? 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِلْمُتَّقِينَ'"
          class="justify-start! text-[26px]! leading-[2]! sm:text-[28px]!"
        />
        <p v-if="sample?.translation" class="m-0 font-reading text-base leading-[1.75] text-fg-2">{{ sample.translation }}</p>
        <div v-if="sample?.translation" class="text-xs text-fg-muted">— ตัฟซีร อัล-มุคตะศ็อร (อธิบายความหมายสรุป)</div>
      </article>
      <div class="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-night py-2.5 pl-4 pr-2.5 pb-3 text-white">
        <span class="eq-bars flex h-4 items-end gap-0.5" aria-hidden="true">
          <span class="h-4 w-[3px] rounded-[1px] bg-neon" />
          <span class="h-4 w-[3px] rounded-[1px] bg-neon" />
          <span class="h-4 w-[3px] rounded-[1px] bg-neon" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.4]">
          <span class="text-sm font-semibold">อัล-บะเกาะเราะฮ์ <span class="font-normal text-on-dark-muted">วัวตัวหนึ่ง</span></span>
          <span class="text-xs text-on-dark-muted"><span class="font-semibold text-neon">อายะห์ 2</span> · มิชารี อัล-อะฟาซี</span>
        </span>
        <span aria-hidden="true" class="flex size-[42px] items-center justify-center rounded-full bg-neon text-night shadow-[0_0_16px_var(--color-neon-glow)]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
        </span>
        <span aria-hidden="true" class="absolute inset-x-4 bottom-[5px] h-0.5 rounded-[1px] bg-white/15"><span class="block h-0.5 w-[37%] rounded-[1px] bg-neon" /></span>
      </div>
    </div>
  </section>
</template>
