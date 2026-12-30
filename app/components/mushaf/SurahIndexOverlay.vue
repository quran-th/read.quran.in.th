<script setup lang="ts">
/**
 * The surah index for Mushaf layouts without room beside the sheet: a drawer over the page from the
 * left, under the star and surah name that open it. From tablet up it starts below the header, so they
 * stay in reach to close it.
 */
import { ref, toRef } from "vue";

const props = defineProps<{ open: boolean; currentSurah?: number; currentPage?: number }>();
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
          class="index-panel absolute inset-y-0 left-0 flex w-[calc(308px+env(safe-area-inset-left))] max-w-[86vw] flex-col rounded-r-[20px] bg-paper-pill pt-[max(0.5rem,env(safe-area-inset-top))] pr-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[calc(0.75rem+env(safe-area-inset-left))] shadow-[8px_0_24px_rgba(60,45,25,0.12)]"
        >
          <ReadingSurahIndex
            class="min-h-0 flex-1"
            :current-surah="currentSurah"
            :current-page="currentPage"
            @select="emit('select', $event)"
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
  transform: translateX(-100%);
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
