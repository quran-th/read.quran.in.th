<script setup lang="ts">
import { noBreakParts } from "~/utils/thaiWordBreak";

// Keeps transliterated terms on one line; the text itself is unchanged
const props = defineProps<{ text: string }>();
const parts = computed(() => noBreakParts(props.text));
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"><span v-if="part.keep" class="whitespace-nowrap">{{ part.text }}</span><template v-else>{{ part.text }}</template></template>
</template>
