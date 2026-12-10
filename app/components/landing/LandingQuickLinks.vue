<script setup lang="ts">
const links = [
  { to: '/1', label: 'อัล-ฟาติฮะฮ์' },
  { to: '/18', label: 'อัล-กะฮ์ฟิ' },
  { to: '/36', label: 'ยาซีน' },
  { to: '/67', label: 'อัล-มุลก์' },
  { to: '/2/255', label: 'อายะตุลกุรสีย์ 2:255' },
  { to: '/page/582', label: 'ญุซ 30' },
]
</script>

<template>
  <section aria-label="เริ่มจากซูเราะห์ที่อ่านบ่อย" class="border-y border-hairline">
    <div class="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-2.5 px-6 py-[22px]">
      <span class="mr-2 text-sm text-fg-muted">เริ่มจากที่อ่านบ่อย</span>
      <NuxtLink
        v-for="l in links"
        :key="l.to"
        :to="l.to"
        class="flex h-11 items-center rounded-full border border-line px-4 text-sm"
      >
        {{ l.label }}
      </NuxtLink>
    </div>
  </section>
</template>
