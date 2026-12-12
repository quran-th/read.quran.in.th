<script setup lang="ts">
import { useAccountStore } from '~/stores/accountStore'

// Sign-in (and connecting a second provider) comes back as a plain page load, so without this the reader gets no sign that it worked
const SHOW_MS = 5000

const account = useAccountStore()
const mode = computed(() => (account.arrived ? 'ok' : account.failed ? 'failed' : account.linkResult))
const TEXT = {
  ok: ['เข้าสู่ระบบเรียบร้อยแล้ว', 'ที่คั่นหน้าและรายการท่องจำจะซิงก์กับบัญชีนี้ทุกเครื่อง'],
  failed: ['เข้าสู่ระบบไม่สำเร็จ', 'ลองเข้าสู่ระบบอีกครั้งได้ที่คลังของฉัน'],
  linked: ['เชื่อมบัญชีเรียบร้อยแล้ว', 'ตอนนี้เข้าสู่ระบบได้ทั้ง Google และ LINE และยังเป็นบัญชีเดียวกัน'],
  link_taken: ['เชื่อมบัญชีนี้ไม่ได้', 'บัญชี Google หรือ LINE นี้ถูกใช้กับบัญชีอื่นอยู่แล้ว ลองเลือกบัญชีอื่น หรือเข้าสู่ระบบด้วยบัญชีนั้นแทน'],
  link_failed: ['เชื่อมบัญชีไม่สำเร็จ', 'ลองเชื่อมอีกครั้งได้ที่คลังของฉัน'],
} as const
const OK_MODES = ['ok', 'linked']
const shown = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(() => account.init())
watch(mode, (m) => {
  clearTimeout(timer)
  shown.value = !!m
  if (m) timer = setTimeout(close, SHOW_MS)
}, { immediate: true })

function close() {
  clearTimeout(timer)
  shown.value = false
  account.arrived = false
  account.linkResult = null
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div
    v-if="account.claimCode"
    role="status"
    class="fixed inset-x-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-[110] mx-auto flex max-w-sm flex-col gap-1 rounded-2xl bg-raised px-4 py-3 text-fg shadow-menu"
  >
    <span class="text-xs font-medium text-fg-muted">กรอกรหัสนี้ในเบราว์เซอร์</span>
    <span class="text-3xl font-semibold tracking-[0.3em] text-accent">{{ account.claimCode }}</span>
    <span class="text-xs leading-snug text-pretty text-fg-muted">เราเปิดเบราว์เซอร์ให้เข้าสู่ระบบแล้ว เมื่อเข้าสู่ระบบเสร็จ ให้พิมพ์รหัส 4 หลักนี้ในหน้าเบราว์เซอร์ เพื่อส่งบัญชีกลับมาที่แอปนี้</span>
  </div>
  <Transition
    enter-from-class="-translate-y-3 opacity-0"
    leave-to-class="-translate-y-3 opacity-0"
    enter-active-class="transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-opacity"
    leave-active-class="transition-[translate,opacity] duration-200 ease-in motion-reduce:transition-opacity"
  >
    <div
      v-if="shown && mode"
      role="status"
      class="fixed inset-x-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-[110] mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-raised py-2.5 pr-1.5 pl-3.5 text-fg shadow-menu"
    >
      <span
        class="flex size-8 shrink-0 items-center justify-center rounded-full"
        :class="OK_MODES.includes(mode) ? 'bg-accent-tint text-accent' : 'bg-surface-2 text-fg-2'"
        aria-hidden="true"
      >
        <svg v-if="OK_MODES.includes(mode)" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 7v6M12 17h.01" /></svg>
      </span>
      <span class="flex min-w-0 flex-1 flex-col leading-snug">
        <span class="text-sm font-semibold">{{ TEXT[mode][0] }}</span>
        <span class="text-xs text-fg-muted">
          {{ TEXT[mode][1] }}
        </span>
      </span>
      <button
        type="button"
        aria-label="ปิด"
        class="flex size-11 shrink-0 items-center justify-center rounded-xl text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        @click="close"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
  </Transition>
</template>
