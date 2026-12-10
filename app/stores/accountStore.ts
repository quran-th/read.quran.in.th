import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { feature } from '~/composables/useTrack'

/**
 * The reader's optional account, shared with quran.in.th/learn (LINE sign-in). Client only: pages are
 * cached for everyone, so nothing about the reader is ever rendered on the server.
 */
interface Me {
  user: { id: string; providers: string[] } | null
  providers?: { line?: boolean; dev?: boolean }
}

const USER_KEY = 'account:user'
const LEARN_AUTH = 'https://quran.in.th/learn/api/auth/line'
// Browsers built into social and chat apps (same list as Learn's src/scripts/in-app.ts). The provider can hand off
// to another browser and come back to a place with no session, so sign-in is not offered there.
const IN_APP = /\bLine\/|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Twitter|TikTok|musical_ly|BytedanceWebview|MicroMessenger|KAKAOTALK|Snapchat|Pinterest|LinkedInApp|Zalo|; wv\)/i

function isInAppBrowser() {
  const ua = navigator.userAgent
  if (IN_APP.test(ua) || 'TelegramWebviewProxy' in window) return true
  // Any other iOS web view leaves out "Safari". A site added to the home screen does too, and is not one.
  const ios = /iPhone|iPad|iPod/.test(ua)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return ios && !standalone && !/Safari\//.test(ua)
}

function readUser() {
  try {
    return window.localStorage.getItem(USER_KEY)
  }
  catch {
    return null
  }
}

function writeUser(id: string | null) {
  try {
    if (id) window.localStorage.setItem(USER_KEY, id)
    else window.localStorage.removeItem(USER_KEY)
  }
  catch {
    // The session still works for this visit
  }
}

export const useAccountStore = defineStore('account', () => {
  const userId = ref<string | null>(null)
  /** True until the first answer from /me (or the cached account when offline) */
  const loading = ref(true)
  const inApp = ref(false)
  const devLogin = ref(false)
  /** The last sign-in came back without a session */
  const failed = ref(false)
  const signedIn = computed(() => !!userId.value)
  let started = false

  async function refresh() {
    try {
      // One call per page load: $fetch would retry a 5xx once, which only doubles the noise when the account
      // service is down; the cached account covers that case below
      const me = await $fetch<Me>('/api/account/me', { retry: 0 })
      userId.value = me.user?.id ?? null
      devLogin.value = !!me.providers?.dev
      writeUser(userId.value)
    }
    catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      // Offline: keep using the cached account so changes keep queuing for it
      if (status === 401) {
        userId.value = null
        writeUser(null)
      }
      else {
        userId.value = readUser()
      }
    }
    finally {
      loading.value = false
    }
  }

  /** The page's own address, without the one-off sign-in result */
  function shareableUrl() {
    const url = new URL(window.location.href)
    url.searchParams.delete('auth')
    return url.href
  }

  function init() {
    if (started || !import.meta.client) return
    started = true
    inApp.value = isInAppBrowser()
    const url = new URL(window.location.href)
    const result = url.searchParams.get('auth')
    if (result) {
      failed.value = result === 'failed'
      url.searchParams.delete('auth')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    userId.value = readUser()
    // Coming back from the provider with a session: a completed sign-in
    const arrived = !!result && result !== 'failed'
    void refresh().then(() => {
      if (arrived && userId.value) feature('sign_in')
    })
  }

  /** LINE signs in on quran.in.th/learn, which sets the shared session and sends the reader back here */
  function signIn() {
    failed.value = false
    window.location.assign(`${LEARN_AUTH}?return=${encodeURIComponent(shareableUrl())}`)
  }

  /** Local quran-learn with DEV_LOGIN: a test user, signed in through this origin's proxy */
  async function signInDev() {
    failed.value = false
    const ok = await $fetch('/api/account/auth/dev', { method: 'POST', body: {} }).then(() => true, () => false)
    if (ok) {
      await refresh()
      if (userId.value) feature('sign_in')
    }
    else failed.value = true
  }

  /** Ends the session; libraryStore clears the account's lists from this device when userId goes null */
  async function signOut(beforeSignOut?: () => Promise<void>) {
    await beforeSignOut?.()
    await $fetch('/api/account/logout', { method: 'POST' }).catch(() => null)
    userId.value = null
    writeUser(null)
  }

  return { userId, signedIn, loading, inApp, devLogin, failed, init, refresh, signIn, signInDev, signOut, shareableUrl }
})
