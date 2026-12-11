<script setup lang="ts">
/**
 * The verse reader's ayah bookmark: the same mood, colour and note as a Mushaf page bookmark, in the
 * reader's own look. A bottom sheet on phones, a small centred dialog from tablets up, like reader settings.
 */
import { ref, toRef } from "vue";
import type { Bookmark, BookmarkColor, BookmarkIcon } from "~/stores/libraryStore";

const props = defineProps<{
  visible: boolean;
  bookmark?: Bookmark;
  surahName?: string;
  surahNumber: number;
  ayah: number;
}>();

const emit = defineEmits<{
  "update:visible": [value: boolean];
  save: [style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string }];
  remove: [];
}>();

const panel = ref<HTMLElement | null>(null);
const editor = ref<{ saveNote: () => void } | null>(null);

function close() {
  editor.value?.saveNote();
  emit("update:visible", false);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") close();
}

useScrollLock(toRef(props, "visible"));
useFocusTrap(panel, toRef(props, "visible"));
</script>

<template>
  <Teleport to="body">
    <Transition name="modal" appear>
      <div
        v-if="visible"
        class="fixed inset-0 z-[100] flex items-end justify-center md:items-center"
        @keydown="onKeydown"
      >
        <div class="absolute inset-0 bg-night/40" aria-hidden="true" @click="close" />
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ayah-bookmark-title"
          class="modal-panel scrollbar-dot scrollbar-ui relative max-h-[85dvh] w-full max-w-[420px] overflow-y-auto rounded-t-[20px] bg-canvas px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] md:rounded-2xl md:pt-4 md:pb-5 md:shadow-menu"
        >
          <div class="mx-auto mb-2 h-1 w-10 rounded-full bg-line md:hidden" aria-hidden="true" />
          <div class="mb-3 flex items-center gap-2">
            <div class="min-w-0 flex-1">
              <h2 id="ayah-bookmark-title" class="text-[17px] font-bold text-fg">ที่คั่นอายะห์</h2>
              <p class="truncate text-xs text-fg-muted">
                {{ surahName ? `ซูเราะห์${surahName}` : `ซูเราะห์ที่ ${surahNumber}` }} · อายะห์ {{ ayah }}
              </p>
            </div>
            <button
              type="button"
              aria-label="ปิด"
              class="-mr-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
              @click="close"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <ReadingBookmarkEditor
            ref="editor"
            variant="app"
            :bookmark="bookmark"
            @save="emit('save', $event)"
            @remove="emit('remove')"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-active .modal-panel,
.modal-leave-active .modal-panel {
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .modal-panel,
.modal-leave-to .modal-panel {
  transform: translateY(100%);
}
@media (min-width: 768px) {
  .modal-enter-from .modal-panel,
  .modal-leave-to .modal-panel {
    transform: scale(0.97) translateY(8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active,
  .modal-enter-active .modal-panel,
  .modal-leave-active .modal-panel {
    transition: none;
  }
}
</style>
