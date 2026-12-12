<script setup lang="ts">
/**
 * The surah index for Mushaf layouts without room beside the sheet: a bottom sheet
 * on phones, a panel over the page from the right from tablet up. It starts below
 * the header so the pressed ซูเราะห์ button stays in reach to close it.
 */
import { ref, toRef } from "vue";

const props = defineProps<{ open: boolean; currentSurah?: number }>();
const emit = defineEmits<{ select: [surah: number]; close: [] }>();

const panel = ref<HTMLElement | null>(null);
const open = toRef(props, "open");

useScrollLock(open);
useFocusTrap(panel, open);
</script>

<template>
  <Teleport to="body">
    <Transition name="index">
      <div v-if="open" class="fixed inset-0 z-50 font-sans md:top-[var(--reader-top,64px)]">
        <div class="index-scrim absolute inset-0 bg-[rgba(40,32,20,0.28)] md:bg-[rgba(40,32,20,0.16)]" aria-hidden="true" @click="emit('close')" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-label="สารบัญซูเราะห์"
          class="index-panel absolute inset-x-0 bottom-0 flex h-[80dvh] flex-col rounded-t-[20px] bg-paper-pill px-3 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(60,45,25,0.12)] md:inset-x-auto md:top-0 md:right-0 md:h-auto md:w-[calc(308px+env(safe-area-inset-right))] md:pr-[calc(0.75rem+env(safe-area-inset-right))] md:rounded-none md:rounded-l-[20px] md:pt-2 md:pb-3 md:shadow-[-8px_0_24px_rgba(60,45,25,0.12)]"
        >
          <div class="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-[#cdc6b8] md:hidden" aria-hidden="true" />
          <ReadingSurahIndex
            class="min-h-0 flex-1"
            :current-surah="currentSurah"
            @select="emit('select', $event)"
            @close="emit('close')"
            @navigate="emit('close')"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.index-enter-active,
.index-leave-active {
  transition: opacity 0.2s ease;
}
.index-enter-active .index-panel,
.index-leave-active .index-panel {
  transition: transform 0.28s cubic-bezier(0.32, 0.72, 0, 1);
}
.index-enter-from,
.index-leave-to {
  opacity: 0;
}
.index-enter-from .index-panel,
.index-leave-to .index-panel {
  transform: translateY(100%);
}
@media (min-width: 768px) {
  .index-enter-from .index-panel,
  .index-leave-to .index-panel {
    transform: translateX(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .index-enter-active,
  .index-leave-active,
  .index-enter-active .index-panel,
  .index-leave-active .index-panel {
    transition: none;
  }
}
</style>
