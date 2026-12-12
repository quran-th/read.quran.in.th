import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { feature } from '~/composables/useTrack'

/**
 * The reader's optional account, shared with quran.in.th/learn (Google or LINE sign-in, kept by quran-auth). Client only: pages are
 * cached for everyone, so nothing about the reader is ever rendered on the server.
 */
export type Provider = 'google' | 'line'

interface Me {
  user: { id: string; providers: string[] } | null
  providers?: { google?: boolean; line?: boolean; dev?: boolean }
}

const USER_KEY = 'account:user'
const LAST_KEY = 'account:last'
const AUTH_URL = 'https://quran.in.th/auth'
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

// The reader added to the iPhone home screen keeps its own cookies, but LINE finishes sign-in in Safari. The app keeps a
// secret here and sends only its hash; once the reader in Safari approves, the app trades the secret for a session.
const CLAIM_KEY = 'account:claim'
const CLAIM_MS = 600_000
const CLAIM_POLL_MS = 3000

interface Claim { secret: string, at: number, hash: string }

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function readClaim(): Claim | null {
  try {
    const claim = JSON.parse(window.localStorage.getItem(CLAIM_KEY) ?? 'null') as Partial<Claim> | null
    if (typeof claim?.secret === 'string' && typeof claim.at === 'number' && typeof claim.hash === 'string' && Date.now() - claim.at < CLAIM_MS) {
      return { secret: claim.secret, at: claim.at, hash: claim.hash }
    }
    if (claim) window.localStorage.removeItem(CLAIM_KEY)
  }
  catch {
    // No storage, no hand-over
  }
  return null
}

function clearClaim() {
  try {
    window.localStorage.removeItem(CLAIM_KEY)
  }
  catch {
    // Nothing stored
  }
}

/** A new claim stored for this sign-in, and the hash that goes in the URL; null when it cannot be stored */
async function newClaim() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const secret = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  const hash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
  try {
    window.localStorage.setItem(CLAIM_KEY, JSON.stringify({ secret, at: Date.now(), hash }))
  }
  catch {
    return null
  }
  return hash
}

/** The 4 digits quran-auth asks for before it hands the account over: the reader reads them off this app and types them in the browser */
function deviceCode(hash: string) {
  return String(Number.parseInt(hash.slice(0, 8), 16) % 10000).padStart(4, '0')
}

function isProvider(value: unknown): value is Provider {
  return value === 'google' || value === 'line'
}

/** The provider used last on this device: quran-auth's ql_last cookie is shared across quran.in.th; storage covers where it is missing */
function readLastProvider(): Provider | null {
  const fromCookie = document.cookie.match(/(?:^|;\s*)ql_last=([^;]+)/)?.[1]
  if (isProvider(fromCookie)) return fromCookie
  try {
    const stored = window.localStorage.getItem(LAST_KEY)
    return isProvider(stored) ? stored : null
  }
  catch {
    return null
  }
}

const LINK_KEY = 'account:linking'

function consumeLinkMarker() {
  try {
    const marked = window.sessionStorage.getItem(LINK_KEY) !== null
    window.sessionStorage.removeItem(LINK_KEY)
    return marked
  }
  catch {
    return false
  }
}

const PROFILE_KEY = 'account:profile'
const PICTURE_HOSTS = new Set(['lh3.googleusercontent.com', 'profile.line-scdn.net', 'obs.line-scdn.net'])

export interface Profile { name: string, picture: string | null, provider: Provider | null }
interface StoredProfile extends Profile { userId: string }
interface Delivered extends Profile { userId: string }

/** What quran-auth hands over after sign-in ({u, n, p, v}), kept only when it is well-formed; anything else is dropped */
function parseProfile(raw: unknown): Delivered | null {
  const p = raw as { u?: unknown, n?: unknown, p?: unknown, v?: unknown } | null
  if (typeof p?.u !== 'string' || !p.u || typeof p.n !== 'string' || !p.n.trim() || p.n.length > 80) return null
  let picture: string | null = null
  if (typeof p.p === 'string') {
    try {
      const url = new URL(p.p)
      if (url.protocol === 'https:' && PICTURE_HOSTS.has(url.hostname)) picture = url.href
    }
    catch {
      // Not a URL: no picture
    }
  }
  return { userId: p.u, name: p.n.trim(), picture, provider: isProvider(p.v) ? p.v : null }
}

function readStoredProfile(): StoredProfile | null {
  try {
    const stored = JSON.parse(window.localStorage.getItem(PROFILE_KEY) ?? 'null') as Partial<StoredProfile> | null
    return parseProfile({ u: stored?.userId, n: stored?.name, p: stored?.picture, v: stored?.provider })
  }
  catch {
    return null
  }
}

function writeStoredProfile(profile: StoredProfile | null) {
  try {
    if (profile) window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    else window.localStorage.removeItem(PROFILE_KEY)
  }
  catch {
    // The account works without a name and picture
  }
}

/** The short-lived ql_profile cookie from sign-in. Left in place: quran-learn reads it too, and it expires on its own */
function readProfileCookie(): Delivered | null {
  const raw = document.cookie.match(/(?:^|;\s*)ql_profile=([^;]+)/)?.[1]
  if (!raw) return null
  try {
    const json = atob(raw.replace(/-/g, '+').replace(/_/g, '/'))
    return parseProfile(JSON.parse(new TextDecoder().decode(Uint8Array.from(json, c => c.charCodeAt(0)))))
  }
  catch {
    return null
  }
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
  /** Which providers the sign-in service offers; both until it has answered */
  const enabled = ref<Record<Provider, boolean>>({ google: true, line: true })
  /** Providers linked to the signed-in account; empty when not known (signed out, or offline) */
  const linked = ref<Provider[]>([])
  const lastProvider = ref<Provider | null>(null)
  /** Result of connecting a second provider, shown once (see SignInToast) */
  /** Shown in the home-screen app while it waits for the browser to hand the account over */
  const claimCode = ref<string | null>(null)
  const storedProfile = ref<StoredProfile | null>(null)
  /** Name and picture from the provider, kept on this device only; null for readers signed in before this existed, or offline */
  const profile = computed(() => (storedProfile.value && storedProfile.value.userId === userId.value ? storedProfile.value : null))
  const linkResult = ref<'linked' | 'link_taken' | 'link_failed' | null>(null)
  /** The last sign-in came back without a session */
  const failed = ref(false)
  /** Just came back from the provider signed in: shown once as a welcome (see SignInToast) */
  const arrived = ref(false)
  const signedIn = computed(() => !!userId.value)
  let started = false
  let claimTimer: ReturnType<typeof setInterval> | undefined
  let claiming = false
  let claimInFlight = false

  /** Keeps a fresh profile for the signed-in account, and drops one that belongs to someone else */
  function syncProfile(delivered: Delivered | null) {
    // A profile for another account (an old cookie, a stale claim) is ignored
    const fresh = delivered?.userId === userId.value ? delivered : null
    const current = storedProfile.value
    if (userId.value && fresh) {
      const same = current?.userId === userId.value && current.name === fresh.name && current.picture === fresh.picture && current.provider === fresh.provider
      if (same) return
      storedProfile.value = fresh
    }
    else if (storedProfile.value?.userId !== userId.value) storedProfile.value = null
    writeStoredProfile(storedProfile.value)
  }

  async function refresh(claimed: Delivered | null = null) {
    try {
      // One call per page load: $fetch would retry a 5xx once, which only doubles the noise when the account
      // service is down; the cached account covers that case below
      const me = await $fetch<Me>('/api/account/me', { retry: 0 })
      userId.value = me.user?.id ?? null
      devLogin.value = !!me.providers?.dev
      if (me.providers) enabled.value = { google: !!me.providers.google, line: !!me.providers.line }
      linked.value = (me.user?.providers ?? []).filter(isProvider)
      lastProvider.value = readLastProvider()
      if (lastProvider.value) {
        try {
          window.localStorage.setItem(LAST_KEY, lastProvider.value)
        }
        catch {
          // The cookie still carries it
        }
      }
      writeUser(userId.value)
      syncProfile(readProfileCookie() ?? claimed)
    }
    catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      // Offline: keep using the cached account so changes keep queuing for it
      if (status === 401) {
        userId.value = null
        linked.value = []
        writeUser(null)
        syncProfile(null)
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

  function stopClaiming() {
    claimCode.value = null
    clearInterval(claimTimer)
    claimTimer = undefined
    if (!claiming) return
    claiming = false
    document.removeEventListener('visibilitychange', onClaimVisibility)
    window.removeEventListener('focus', tryClaim)
    window.removeEventListener('pageshow', tryClaim)
  }

  async function tryClaim() {
    if (claimInFlight) return
    const claim = readClaim()
    if (!claim || userId.value) {
      clearClaim()
      stopClaiming()
      // Where the app shares the browser's storage (Android), the browser's tab used the claim up: look once more
      if (!userId.value) void refresh()
      return
    }
    claimInFlight = true
    try {
      const res = await $fetch<{ status: string, profile?: unknown }>('/api/account/handoff/claim', { method: 'POST', body: { secret: claim.secret }, retry: 0 })
      if (res.status !== 'ok') return
      clearClaim()
      stopClaiming()
      await refresh(parseProfile(res.profile))
      if (userId.value) {
        arrived.value = true
        feature('sign_in')
      }
    }
    catch (error) {
      // Gone: expired, or already used. Anything else (offline) is tried again on the next tick
      if ((error as { statusCode?: number }).statusCode === 404) {
        clearClaim()
        stopClaiming()
        void refresh()
      }
    }
    finally {
      claimInFlight = false
    }
  }

  function onClaimVisibility() {
    clearInterval(claimTimer)
    claimTimer = undefined
    if (document.visibilityState !== 'visible') return
    void tryClaim()
    claimTimer = setInterval(tryClaim, CLAIM_POLL_MS)
  }

  /** Waits for the sign-in started from this home-screen app to be approved in Safari */
  function startClaiming() {
    if (claiming) return
    const claim = readClaim()
    if (claim) claimCode.value = deviceCode(claim.hash)
    claiming = true
    document.addEventListener('visibilitychange', onClaimVisibility)
    window.addEventListener('focus', tryClaim)
    window.addEventListener('pageshow', tryClaim)
    onClaimVisibility()
  }

  function init() {
    if (started || !import.meta.client) return
    started = true
    inApp.value = isInAppBrowser()
    const url = new URL(window.location.href)
    const result = url.searchParams.get('auth')
    if (result) {
      // A failure after link() is about connecting, not signing in
      const linking = result === 'failed' && consumeLinkMarker()
      failed.value = result === 'failed' && !linking
      if (linking) linkResult.value = 'link_failed'
      if (result === 'linked' || result === 'link_taken') linkResult.value = result
      url.searchParams.delete('auth')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    userId.value = readUser()
    storedProfile.value = readStoredProfile()
    lastProvider.value = readLastProvider()
    // Coming back from the provider with a session: a completed sign-in (linking is not one)
    const returned = !!result && result !== 'failed' && !linkResult.value
    if (result) consumeLinkMarker()
    void refresh().then(() => {
      // A sign-in started from this home-screen app may be waiting for approval in Safari
      if (readClaim()) startClaiming()
      if (!returned || !userId.value) return
      arrived.value = true
      feature('sign_in')
    })
  }

  /** Lets the home-screen app on this device use the account just signed in here (see pages/signed-in); throws when Learn refuses */
  async function approveHandoff(state: string, code: string) {
    await $fetch('/api/account/handoff/approve', { method: 'POST', body: { state, code }, retry: 0 })
  }

  /** Sign-in happens on quran.in.th/auth, which sets the shared session and sends the reader back here */
  async function signIn(provider: Provider) {
    failed.value = false
    const url = `${AUTH_URL}/${provider}?return=${encodeURIComponent(shareableUrl())}`
    const claim = isStandalone() ? await newClaim() : null
    if (!claim) {
      window.location.assign(url)
      return
    }
    // Opened on top, so this page stays alive underneath to pick up the session when the reader comes back
    const withClaim = `${url}&claim=${claim}`
    if (window.open(withClaim, '_blank')) startClaiming()
    else window.location.assign(withClaim)
  }

  /** Attaches a second provider to the signed-in account; the provider sends the reader back with ?auth=linked or link_taken */
  async function link(provider: Provider) {
    try {
      try {
        window.sessionStorage.setItem(LINK_KEY, '1')
      }
      catch {
        // Without the marker a failure reads as a sign-in failure
      }
      const res = await $fetch<{ url: string }>('/api/account/link', { method: 'POST', body: { provider, return: shareableUrl() }, retry: 0 })
      window.location.assign(res.url)
    }
    catch {
      consumeLinkMarker()
      linkResult.value = 'link_failed'
    }
  }

  /** Local quran-auth with DEV_LOGIN: a test user, signed in through this origin's proxy */
  async function signInDev() {
    failed.value = false
    const ok = await $fetch('/api/account/dev', { method: 'POST', body: {} }).then(() => true, () => false)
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
    linked.value = []
    writeUser(null)
    syncProfile(null)
  }

  return { userId, profile, signedIn, loading, inApp, devLogin, claimCode, enabled, linked, lastProvider, linkResult, failed, arrived, init, refresh, signIn, link, signInDev, signOut, shareableUrl, approveHandoff }
})
