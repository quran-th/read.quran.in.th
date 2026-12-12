<script setup lang="ts">
import { useAccountStore } from "~/stores/accountStore";

definePageMeta({ bottomNav: true });

useSeoMeta({
  title: "คลังของฉัน",
  description: "ที่คั่นหน้า รายการอ่านล่าสุด และหน้าท่องจำของคุณ",
  robots: "noindex",
});

const account = useAccountStore();
</script>

<template>
  <div class="mx-auto flex min-h-[70dvh] w-full max-w-[640px] md:max-w-3xl lg:max-w-4xl flex-col bg-canvas pb-6 font-sans text-fg">
    <header class="px-5 pt-5 md:pt-8">
      <h1 class="text-[22px] font-bold">คลังของฉัน</h1>
      <p class="mt-1 text-[13px] text-fg-muted">
        <ClientOnly>{{ account.signedIn ? "ซิงก์กับบัญชีแล้ว เปิดเครื่องไหนก็เจอรายการเดียวกัน" : "รายการเก็บไว้ในเครื่องนี้ เข้าสู่ระบบเพื่อเปิดดูได้ทุกเครื่อง" }}</ClientOnly>
      </p>
    </header>
    <ClientOnly>
      <LibraryContent class="pt-1" />
      <template #fallback>
        <div class="flex flex-col gap-3 px-5 pt-4" aria-hidden="true">
          <div class="h-9 animate-pulse rounded-xl bg-surface-2" />
          <div v-for="n in 4" :key="n" class="h-[60px] animate-pulse rounded-xl bg-surface" />
        </div>
      </template>
    </ClientOnly>
  </div>
</template>
