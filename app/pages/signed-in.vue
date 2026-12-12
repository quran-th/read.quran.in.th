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

// The home-screen icon and name as iOS shows them (apple-touch-icon, apple-mobile-web-app-title in nuxt.config.ts)
const APP_ICON = '/apple-touch-icon.png'
const APP_NAME = 'อัลกุรอาน'

const account = useAccountStore()
const library = useLibraryStore()
const phase = ref<'loading' | 'ask' | 'sending' | 'done' | 'expired' | 'wrong' | 'error'>('loading')
let state = ''
const code = ref('')
const codeInput = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const pictureFailed = ref(false)
const profile = computed(() => account.profile)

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
  await nextTick()
  codeInput.value?.focus()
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
  <main class="flex min-h-dvh items-start justify-center bg-canvas px-6 pt-[max(4rem,calc(env(safe-area-inset-top)+3rem))] pb-[env(safe-area-inset-bottom)] text-fg">
    <div v-if="phase !== 'loading'" class="flex w-full max-w-sm flex-col items-center text-center">
      <span class="relative" aria-hidden="true">
        <img :src="APP_ICON" alt="" width="64" height="64" class="size-16 rounded-[22%] shadow-menu">
        <span v-if="phase === 'done'" class="absolute -right-1.5 -bottom-1.5 flex size-6 items-center justify-center rounded-full bg-accent text-on-accent">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        </span>
      </span>
      <h1 class="mt-5 text-xl font-semibold">
        {{ phase === 'done' ? 'เข้าสู่ระบบเรียบร้อยแล้ว' : phase === 'expired' ? 'คำขอนี้ใช้ไม่ได้แล้ว' : 'กรอกรหัสจากแอป' }}
      </h1>

      <div v-if="phase !== 'expired'" class="w-full">
        <div class="mx-auto mt-5 flex max-w-full items-center gap-3 rounded-2xl bg-surface py-2.5 pr-5 pl-2.5 text-left">
          <img
            v-if="profile?.picture && !pictureFailed"
            :src="profile.picture"
            alt=""
            referrerpolicy="no-referrer"
            class="size-10 shrink-0 rounded-full bg-accent-tint object-cover"
            @error="pictureFailed = true"
          >
          <span v-else class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-tint text-base font-semibold text-accent" aria-hidden="true">{{ profile ? [...profile.name][0] : '' }}</span>
          <span class="flex min-w-0 flex-col leading-snug">
            <span class="truncate text-sm font-medium">{{ profile?.name ?? 'บัญชีที่เพิ่งเข้าสู่ระบบ' }}</span>
            <span v-if="profile?.provider" class="text-xs text-fg-muted">ผ่าน {{ profile.provider === 'google' ? 'Google' : 'LINE' }}</span>
          </span>
        </div>
      </div>

      <div class="mt-2 w-full" aria-live="polite">
        <template v-if="phase === 'done'">
          <p class="mt-3 text-base text-pretty text-fg-2">
            กลับไปที่<span class="whitespace-nowrap">แอป <img :src="APP_ICON" alt="" width="20" height="20" class="mx-0.5 inline-block size-5 rounded-[22%] align-text-bottom"> {{ APP_NAME }}</span> ได้เลย บัญชีนี้<span class="whitespace-nowrap">พร้อมใช้งาน</span>ในแอปแล้ว
          </p>
          <NuxtLink to="/" class="mt-8 inline-flex min-h-11 items-center px-3 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            อ่านต่อในเบราว์เซอร์นี้
          </NuxtLink>
        </template>

        <template v-else-if="phase === 'expired'">
          <p class="text-base text-pretty text-fg-2">
            คำขอนี้หมดอายุหรือกรอกรหัสผิดหลายครั้งเกินไป ลองเข้าสู่ระบบจากแอปจากหน้าโฮมอีกครั้ง
          </p>
          <NuxtLink to="/" class="mt-8 inline-flex min-h-11 items-center px-3 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            อ่านต่อในเบราว์เซอร์นี้
          </NuxtLink>
        </template>

        <template v-else>
          <p class="mt-5 text-base text-pretty text-fg-2">
            หน้านี้เปิดในเบราว์เซอร์เพื่อเข้าสู่ระบบให้<span class="whitespace-nowrap">แอป <img :src="APP_ICON" alt="" width="20" height="20" class="mx-0.5 inline-block size-5 rounded-[22%] align-text-bottom"> {{ APP_NAME }}</span> จากหน้าโฮม เปิดแอปดูรหัส 4 หลัก แล้วกรอกที่นี่
          </p>
          <label for="handoff-code" class="mt-5 block text-sm font-medium">รหัส 4 หลัก</label>
          <div class="relative mt-2 flex justify-center gap-2">
            <span
              v-for="i in 4"
              :key="i"
              class="flex size-14 items-center justify-center rounded-2xl bg-surface text-2xl font-semibold tabular-nums"
              :class="focused && Math.min(code.length, 3) === i - 1 ? 'inset-ring-2 inset-ring-accent' : ''"
              aria-hidden="true"
            >{{ code[i - 1] ?? '' }}</span>
            <input
              id="handoff-code"
              ref="codeInput"
              v-model="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="4"
              pattern="[0-9]*"
              class="absolute inset-0 size-full cursor-text opacity-0"
              @input="code = code.replace(/\D/g, '').slice(0, 4)"
              @focus="focused = true"
              @blur="focused = false"
            >
          </div>
          <p class="mx-auto mt-4 flex items-center justify-center gap-1.5 text-xs text-fg-muted">
            <svg class="size-4 shrink-0" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" /></svg>
            อย่ากรอกรหัสที่คนอื่นส่งมาให้
          </p>
          <p v-if="phase === 'wrong'" class="mt-3 text-sm text-danger">
            รหัสไม่ตรง ตรวจรหัสในแอปแล้วลองอีกครั้ง
          </p>
          <p v-else-if="phase === 'error'" class="mt-3 text-sm text-danger">
            ส่งต่อไม่สำเร็จ ลองแตะอีกครั้ง
          </p>
          <button
            type="button"
            :disabled="phase === 'sending' || code.length !== 4"
            class="mt-8 min-h-12 w-full rounded-2xl bg-accent px-4 text-base font-semibold text-on-accent shadow-pill transition-opacity disabled:bg-surface-2 disabled:text-fg-subtle disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
