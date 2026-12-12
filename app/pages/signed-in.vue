<script setup lang="ts">
import { isStandalone, useAccountStore } from '~/stores/accountStore'
import { useLibraryStore } from '~/stores/libraryStore'

/**
 * Where sign-in (Google or LINE) lands in Safari when it was started from the reader on the home screen, which keeps its own
 * cookies (see accountStore's claim). A page of its own, with nothing else to tap, because approving hands this
 * account to the app.
 */
definePageMeta({ layout: false })
useSeoMeta({ title: 'เข้าสู่ระบบเรียบร้อยแล้ว', robots: 'noindex, nofollow' })

const account = useAccountStore()
const library = useLibraryStore()
const phase = ref<'loading' | 'ask' | 'sending' | 'done' | 'expired' | 'wrong' | 'error'>('loading')
let state = ''
const code = ref('')

onMounted(async () => {
  const url = new URL(window.location.href)
  state = url.searchParams.get('handoff') ?? ''
  url.searchParams.delete('handoff')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  if (!state) return navigateTo('/', { replace: true })
  // Landed in the installed app itself (Android can hand the callback back to it): the session is already here
  if (isStandalone()) return window.location.replace('/?auth=ok')
  account.init()
  if (account.loading) {
    await new Promise<void>((resolve) => {
      const stop = watch(() => account.loading, (loading) => {
        if (loading) return
        stop()
        resolve()
      })
    })
  }
  if (!account.signedIn) return navigateTo('/', { replace: true })
  phase.value = 'ask'
})

async function approve() {
  phase.value = 'sending'
  try {
    await account.approveHandoff(state, code.value)
    phase.value = 'done'
  }
  catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    phase.value = status === 404 ? 'expired' : status === 400 ? 'wrong' : 'error'
  }
}

/** Someone else's account came back from the provider: leave it signed out here, and the app never gets it */
async function notMine() {
  phase.value = 'sending'
  await account.signOut(library.prepareSignOut)
  await navigateTo('/', { replace: true })
}
</script>

<template>
  <main class="flex min-h-dvh items-center justify-center bg-canvas px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-fg">
    <div v-if="phase !== 'loading'" class="flex w-full max-w-sm flex-col items-center text-center">
      <span class="flex size-16 items-center justify-center rounded-full bg-accent-tint text-accent" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
      </span>
      <h1 class="mt-5 text-xl font-semibold">
        เข้าสู่ระบบเรียบร้อยแล้ว
      </h1>

      <div class="mt-2 w-full" aria-live="polite">
        <template v-if="phase === 'done'">
          <p class="text-base text-fg-2">
            เรียบร้อย เปิดแอปอัลกุรอานจากหน้าจอโฮมได้เลย
          </p>
          <NuxtLink to="/" class="mt-8 inline-flex min-h-11 items-center px-3 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            อ่านต่อในเบราว์เซอร์นี้
          </NuxtLink>
        </template>

        <template v-else-if="phase === 'expired'">
          <p class="text-base text-fg-2">
            คำขอนี้หมดอายุหรือกรอกรหัสผิดหลายครั้งเกินไป ลองเข้าสู่ระบบจากแอปบนหน้าจอโฮมอีกครั้ง
          </p>
          <NuxtLink to="/" class="mt-8 inline-flex min-h-11 items-center px-3 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            อ่านต่อในเบราว์เซอร์นี้
          </NuxtLink>
        </template>

        <template v-else>
          <p class="text-base text-fg-2">
            กรอกรหัส 4 หลักที่แสดงอยู่ในแอปอัลกุรอานบนหน้าจอโฮมของเครื่องนี้ เพื่อใช้บัญชีนี้ในแอป อย่ากรอกรหัสที่คนอื่นส่งมาให้
          </p>
          <input
            v-model="code"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="4"
            pattern="[0-9]*"
            aria-label="รหัส 4 หลักจากแอป"
            class="mt-5 h-14 w-full rounded-2xl bg-surface text-center text-2xl tracking-[0.5em] text-fg focus-visible:outline-2 focus-visible:outline-accent"
            @input="code = code.replace(/\D/g, '')"
          >
          <p v-if="phase === 'wrong'" class="mt-3 text-sm text-danger">
            รหัสไม่ตรง ตรวจรหัสในแอปแล้วลองอีกครั้ง
          </p>
          <p v-else-if="phase === 'error'" class="mt-3 text-sm text-danger">
            ส่งต่อไม่สำเร็จ ลองแตะอีกครั้ง
          </p>
          <button
            type="button"
            :disabled="phase === 'sending' || code.length !== 4"
            class="mt-8 min-h-12 w-full rounded-2xl bg-accent px-4 text-base font-semibold text-on-accent shadow-pill transition-opacity disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            @click="approve"
          >
            ยืนยันรหัส
          </button>
          <button
            type="button"
            :disabled="phase === 'sending'"
            class="mt-3 inline-flex min-h-11 items-center px-3 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline disabled:opacity-60"
            @click="notMine"
          >
            ไม่ใช่บัญชีของฉัน?
          </button>
        </template>
      </div>
    </div>
  </main>
</template>
