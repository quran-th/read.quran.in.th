<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
  <div class="flex flex-col gap-2 rounded-2xl bg-surface p-4">
    <h3 class="text-sm font-bold text-fg">{{ title }}</h3>
    <p class="text-sm leading-[1.7] text-fg-2">
      ข้อมูลส่วนนี้อยู่ระหว่างการตรวจทานโดยผู้มีความรู้ และจะแสดงเมื่อผ่านการตรวจแล้ว
    </p>
    <slot />
  </div>
</template>
