<script setup lang="ts">
import type { LoopRange } from "~/stores/recitationStore";
import PlayerSettingsBody from "~/components/reading/player/PlayerSettingsBody.vue";

const open = defineModel<boolean>("open", { required: true });
/** The mushaf page the reader is on, offered as "ช่วง from–to" */
defineProps<{ pageRange?: LoopRange | null }>();
defineEmits<{ toggleThai: [] }>();
</script>

<template>
  <UiSheet v-model:open="open" dark no-header title="ตั้งค่าเสียงอ่าน">
    <PlayerSettingsBody :page-range="pageRange" @toggle-thai="$emit('toggleThai')" @close="open = false" />
  </UiSheet>
</template>
