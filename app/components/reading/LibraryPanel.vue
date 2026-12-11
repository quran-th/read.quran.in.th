<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAccountStore } from '~/stores/accountStore'

interface Props {
  open: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const account = useAccountStore()

const closeButton = ref<{ $el: HTMLElement } | null>(null)
let opener: HTMLElement | null = null

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    closeButton.value?.$el.focus({ preventScroll: true })
  }
  else if (opener && opener !== document.body) {
    opener.focus({ preventScroll: true })
    opener = null
  }
})

function handleKeydown(e: KeyboardEvent) {
  if (props.open && e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-200"
    leave-active-class="transition-opacity duration-150"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div v-if="open" class="fixed inset-0 z-50 font-sans">
      <div class="absolute inset-0 bg-night/40" aria-hidden="true" @click="emit('close')" />
      <!-- A bottom sheet on phones; a full-height sheet on the right from tablet up -->
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        class="absolute inset-x-0 bottom-0 flex h-[85dvh] flex-col rounded-t-[20px] bg-canvas pb-[env(safe-area-inset-bottom)] text-fg shadow-[0_-8px_24px_rgba(17,20,24,0.12)] md:inset-x-auto md:inset-y-0 md:right-0 md:h-auto md:w-[380px] md:rounded-none md:rounded-l-[20px] md:pb-0"
      >
        <div class="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden="true" />
        <div class="flex shrink-0 items-start gap-3 pt-2 pr-2 pl-5 md:pt-4">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
            <h2 id="library-title" class="text-[17px] font-bold">คลังของฉัน</h2>
            <span class="text-xs leading-relaxed text-fg-muted">{{ account.signedIn ? 'ซิงก์กับบัญชีแล้ว เปิดเครื่องไหนก็เจอรายการเดียวกัน' : 'เก็บไว้ในอุปกรณ์นี้' }}</span>
          </div>
          <UiIconButton ref="closeButton" aria-label="ปิด" @click="emit('close')">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </UiIconButton>
        </div>
        <LibraryContent @navigate="emit('close')" />
      </div>
    </div>
  </Transition>
</template>
