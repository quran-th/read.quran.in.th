<script setup lang="ts">
import type { AyahTopic } from "~/composables/useAyahTopics";

defineProps<{ topic: AyahTopic }>();
</script>

<template>
  <div class="px-3 pt-8 pb-0.5">
    <h2 class="text-[17px] leading-snug font-semibold text-balance text-fg md:text-lg"><ThaiText :text="topic.th" /></h2>
    <p class="mt-1.5 text-xs tabular-nums text-fg-muted">อายะห์ {{ topic.from === topic.to ? topic.from : `${topic.from}–${topic.to}` }}</p>
  </div>
</template>
