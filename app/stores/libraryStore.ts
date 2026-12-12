import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useAccountStore } from '~/stores/accountStore'
import { listAdd } from '~/composables/useTrack'

/**
 * The reader's own lists. Kept on this device, and when the reader signs in, synced with the account
 * (this app's /reader endpoints through /api/account). localStorage stays the cache either way, so
 * the lists open instantly and work offline. Keys are stable and every entry carries a timestamp, so
 * the device's lists merge into the account by key at sign-in.
 */
export interface Bookmark {
  /** `a:S:V` for an ayah, `p:N` for a Mushaf page, `b:S:V` for a place in the bilingual book */
  key: string
  kind: 'ayah' | 'page'
  surah?: number
  ayah?: number
  page: number
  mode?: 'mushaf' | 'book'
  /** The tab colour the reader picked; absent on older bookmarks, which show the first colour */
  color?: BookmarkColor
  /** The mood the reader picked; absent on older bookmarks, which show a heart */
  icon?: BookmarkIcon
  /** A Mushaf page bookmark pinned to one ayah by the reader; without it `surah`/`ayah` on a page bookmark are not a pick */
  pinned?: true
  /** A short note of the reader's own, shown when the page's tab is tapped */
  note?: string
  at: number
}

export type BookmarkColor = 'sage' | 'teal' | 'slate' | 'indigo' | 'plum' | 'rose' | 'red' | 'clay' | 'ochre' | 'olive'

/** Light, lively pastels; tabs and chips put dark ink on them */
export const BOOKMARK_COLORS: { key: BookmarkColor; label: string; hex: string }[] = [
  { key: 'sage', label: 'เขียว', hex: '#8fd0a2' },
  { key: 'teal', label: 'เขียวน้ำทะเล', hex: '#7fd3cd' },
  { key: 'slate', label: 'ฟ้า', hex: '#94bdf0' },
  { key: 'indigo', label: 'คราม', hex: '#a3acf5' },
  { key: 'plum', label: 'ม่วง', hex: '#c6a4f0' },
  { key: 'rose', label: 'ชมพู', hex: '#f7a3c0' },
  { key: 'red', label: 'แดง', hex: '#f6928a' },
  { key: 'clay', label: 'ส้ม', hex: '#f9b07c' },
  { key: 'ochre', label: 'เหลือง', hex: '#f6d06a' },
  { key: 'olive', label: 'เขียวมะนาว', hex: '#c3d977' },
]

export type BookmarkIcon = 'heart' | 'star' | 'sun' | 'leaf' | 'drop' | 'flame' | 'bulb' | 'warning'

/** Moods a bookmark can carry, each with the colour it starts in; drawn by components/reading/BookmarkIcon.vue */
export const BOOKMARK_ICONS: { key: BookmarkIcon; label: string; color: BookmarkColor }[] = [
  { key: 'heart', label: 'ประทับใจ', color: 'rose' },
  { key: 'star', label: 'สำคัญ', color: 'plum' },
  { key: 'sun', label: 'มีความหวัง', color: 'ochre' },
  { key: 'leaf', label: 'สงบใจ', color: 'sage' },
  { key: 'drop', label: 'ซึ้งใจ', color: 'slate' },
  { key: 'flame', label: 'มีกำลังใจ', color: 'clay' },
  { key: 'bulb', label: 'ได้ข้อคิด', color: 'olive' },
  // Ayat of warning: the Fire, punishment, the Day of Judgement
  { key: 'warning', label: 'เตือนใจ', color: 'red' },
]

export const BOOKMARK_NOTE_MAX = 140

/** The colour a new bookmark starts in, whatever its mood */
export const DEFAULT_BOOKMARK_COLOR: BookmarkColor = 'red'

/** The colour a bookmark shows: its own, else its mood's, else the default */
export function bookmarkColor(b?: Pick<Bookmark, 'color' | 'icon'>): BookmarkColor {
  return b?.color ?? BOOKMARK_ICONS.find(m => m.key === b?.icon)?.color ?? DEFAULT_BOOKMARK_COLOR
}

export function bookmarkHex(color: BookmarkColor) {
  return BOOKMARK_COLORS.find(c => c.key === color)!.hex
}

export interface RecentEntry {
  /** `s:S` for a surah reading, `p:N` for a Mushaf page */
  key: string
  kind: 'surah' | 'page'
  surah?: number
  ayah?: number
  page?: number
  mode?: 'mushaf' | 'book'
  path: string
  query?: Record<string, string>
  at: number
}

export interface MemoriseEntry {
  page: number
  at: number
  doneAt?: number
}

interface LibraryData {
  v: 1
  bookmarks: Bookmark[]
  recent: RecentEntry[]
  memorise: MemoriseEntry[]
}

const STORAGE_KEY = 'library:v1'
const RECENT_LIMIT = 20
/** The account whose lists the cache holds; absent while the lists are the device's own */
const OWNER_KEY = 'library:owner'
/** Changes not yet accepted by the account, in order, kept across reloads and offline spells */
const QUEUE_KEY = 'library:queue:v1'
/**
 * Reads and writes go to localStorage; the account only catches up. Changes wait in a queue and go up
 * together in one request at most every SYNC_DELAY (and when the tab is hidden), so a reading session
 * of many page turns and taps costs a few writes, not one per change.
 */
const SYNC_DELAY = 20_000
/** The account's copy is fetched again only when this one is older than this (other devices' changes) */
const PULL_EVERY = 5 * 60_000
const PULLED_KEY = 'library:pulled'

interface QueuedChange {
  method: 'PUT' | 'DELETE'
  path: string
  body?: unknown
}

interface Queue {
  user: string
  ops: QueuedChange[]
}

type Lists = Omit<LibraryData, 'v'>

function storageGet(key: string) {
  try {
    return window.localStorage.getItem(key)
  }
  catch {
    return null
  }
}

function storageSet(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  }
  catch {
    // Private mode or a full quota: the lists still work for this visit
  }
}

function readQueue(): Queue | null {
  try {
    const queue = JSON.parse(storageGet(QUEUE_KEY) ?? 'null') as Queue | null
    return queue && typeof queue.user === 'string' && Array.isArray(queue.ops) ? queue : null
  }
  catch {
    return null
  }
}

function writeQueue(queue: Queue | null) {
  storageSet(QUEUE_KEY, queue?.ops.length ? JSON.stringify(queue) : null)
}

/** Turning through the Mushaf is one reading, not a new entry per page */
function continuesReading(previous: RecentEntry | undefined, entry: Pick<RecentEntry, 'kind' | 'mode' | 'page'>) {
  return entry.kind === 'page' && previous?.kind === 'page' && previous.mode === entry.mode
    && Math.abs((previous.page ?? 0) - (entry.page ?? 0)) <= 2
}

function byNewest<T extends { at: number }>(list: T[]) {
  return [...list].sort((a, b) => b.at - a.at)
}

/** The account's lists with this device's unsent changes laid over them */
function withPending(data: Lists, ops: QueuedChange[]): Lists {
  let { bookmarks, recent, memorise } = data
  for (const op of ops) {
    const [, list, rawKey] = op.path.split('/').slice(1)
    const key = rawKey === undefined ? undefined : decodeURIComponent(rawKey)
    if (list === 'bookmarks' && key) {
      bookmarks = bookmarks.filter(b => b.key !== key)
      if (op.method === 'PUT') bookmarks.push(op.body as Bookmark)
    }
    else if (list === 'recent') {
      recent = key ? recent.filter(r => r.key !== key) : []
      if (key && op.method === 'PUT') recent.push(op.body as RecentEntry)
    }
    else if (list === 'memorise' && key) {
      memorise = memorise.filter(m => m.page !== Number(key))
      if (op.method === 'PUT') memorise.push(op.body as MemoriseEntry)
    }
  }
  return { bookmarks: byNewest(bookmarks), recent: byNewest(recent).slice(0, RECENT_LIMIT), memorise: byNewest(memorise) }
}

async function send(method: string, path: string, body?: unknown, keepalive = false) {
  return fetch(`/api/account${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    // Lets the last batch finish after the tab is hidden or closed
    keepalive,
  })
}

function readStorage(): LibraryData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<LibraryData>
    if (data?.v !== 1) return null
    return {
      v: 1,
      bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : [],
      recent: Array.isArray(data.recent) ? data.recent : [],
      memorise: Array.isArray(data.memorise) ? data.memorise : [],
    }
  }
  catch {
    return null
  }
}

export const useLibraryStore = defineStore('library', () => {
  const bookmarks = ref<Bookmark[]>([])
  const recent = ref<RecentEntry[]>([])
  const memorise = ref<MemoriseEntry[]>([])
  /**
   * False until the app has mounted. The server never sees the lists, so reading them any
   * earlier would make the first client render differ from the server's.
   */
  const ready = ref(false)
  let loaded = false
  let applyingRemote = false
  const account = useAccountStore()
  /** Set once the cache holds this account's lists; until then changes stay on the device */
  let owner: string | null = null
  let flushTimer: ReturnType<typeof setTimeout> | undefined
  let flushDue = 0
  let flushing: Promise<boolean> | null = null
  let syncing: Promise<void> | null = null

  function apply(data: LibraryData | null) {
    bookmarks.value = data?.bookmarks ?? []
    recent.value = data?.recent ?? []
    memorise.value = data?.memorise ?? []
  }

  function save() {
    if (applyingRemote) return
    try {
      const data: LibraryData = { v: 1, bookmarks: bookmarks.value, recent: recent.value, memorise: memorise.value }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    }
    catch {
      // Private mode or a full quota: the lists still work for this visit
    }
  }

  function handleStorage(e: StorageEvent) {
    if (e.key !== STORAGE_KEY) return
    applyingRemote = true
    apply(readStorage())
    applyingRemote = false
  }

  /** Reads the saved lists once; every write calls it first so nothing saved is overwritten */
  function load() {
    if (loaded || !import.meta.client) return
    loaded = true
    owner = storageGet(OWNER_KEY)
    apply(readStorage())
    watch([bookmarks, recent, memorise], save, { deep: true, flush: 'sync' })
    window.addEventListener('storage', handleStorage)
    watch(() => [account.loading, account.userId] as const, ([loading, user]) => {
      if (loading) return
      if (user) void sync(user)
      else if (owner) forgetAccount()
    }, { immediate: true })
    window.addEventListener('online', () => {
      if (account.userId) void sync(account.userId)
    })
    document.addEventListener('visibilitychange', () => {
      if (!account.userId) return
      // Leaving: send what is waiting now. Coming back: catch up with other devices if it has been a while
      if (document.visibilityState === 'hidden') void flush(true)
      else void sync(account.userId)
    })
  }

  // ── Account sync ──

  function adopt(data: Lists) {
    const pending = readQueue()
    apply({ v: 1, ...withPending(data, pending?.user === owner ? pending.ops : []) })
  }

  /** Signed out (here or elsewhere): the account's lists leave this device, which starts empty */
  function forgetAccount() {
    owner = null
    storageSet(OWNER_KEY, null)
    storageSet(PULLED_KEY, null)
    apply(null)
  }

  function markPulled() {
    storageSet(PULLED_KEY, String(Date.now()))
  }

  function pulledRecently() {
    return Date.now() - Number(storageGet(PULLED_KEY) ?? 0) < PULL_EVERY
  }

  async function fetchLists(method: string, path: string, body?: unknown): Promise<Lists | null> {
    try {
      const res = await send(method, path, body)
      if (!res.ok) return null
      const data = await res.json() as Partial<Lists>
      return {
        bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : [],
        recent: Array.isArray(data.recent) ? data.recent : [],
        memorise: Array.isArray(data.memorise) ? data.memorise : [],
      }
    }
    catch {
      return null
    }
  }

  function sync(user: string) {
    syncing ??= (async () => {
      const pending = readQueue()
      // Unsent changes from someone else's session never reach this account
      if (pending && pending.user !== user) writeQueue(null)
      if (owner && owner !== user) forgetAccount()
      if (owner !== user) {
        // This device's lists join the account (union by key on the server); offline, retried later
        const merged = await fetchLists('POST', '/reader/library/merge', {
          bookmarks: bookmarks.value,
          recent: recent.value,
          memorise: memorise.value,
        })
        if (!merged || account.userId !== user) return
        owner = user
        storageSet(OWNER_KEY, user)
        adopt(merged)
        markPulled()
        return
      }
      // The lists on this device are already the account's; only look again now and then.
      // Changes queued before a reload still go up with the next batch.
      if (pulledRecently()) {
        if (readQueue()?.ops.length) scheduleFlush(SYNC_DELAY)
        return
      }
      // Send what is waiting first, so the account's copy doesn't undo it
      if (!(await flush())) return
      const data = await fetchLists('GET', '/reader/library')
      if (data && owner === user) {
        adopt(data)
        markPulled()
      }
    })().finally(() => {
      syncing = null
    })
    return syncing
  }

  function enqueue(op: QueuedChange) {
    if (!owner) return
    const queue = readQueue()
    let ops = queue?.user === owner ? queue.ops : []
    ops = ops.filter(o => o.path !== op.path && !(op.path === '/reader/recent' && o.path.startsWith('/reader/recent/')))
    ops.push(op)
    writeQueue({ user: owner, ops })
    scheduleFlush(SYNC_DELAY)
  }

  function scheduleFlush(delay: number) {
    const due = Date.now() + delay
    if (flushTimer && flushDue <= due) return
    clearTimeout(flushTimer)
    flushDue = due
    flushTimer = setTimeout(() => {
      flushTimer = undefined
      void flush()
    }, delay)
  }

  /** Sends every queued change in one request; true once nothing is left. On failure the queue waits for the next try */
  function flush(keepalive = false): Promise<boolean> {
    flushing ??= (async () => {
      clearTimeout(flushTimer)
      flushTimer = undefined
      const queue = readQueue()
      if (!queue?.ops.length) return true
      if (!owner || queue.user !== owner) return false
      const sent = queue.ops
      let status: number
      try {
        status = (await send('POST', '/reader/changes', { ops: sent }, keepalive)).status
      }
      catch {
        return false
      }
      // Signed out, server trouble or rate limited: keep them for later
      if (status === 401 || status === 408 || status === 429 || status >= 500) return false
      // Accepted (a malformed batch would fail the same way every time, so it is dropped too).
      // Changes made while it was on its way stay queued.
      const done = new Set(sent.map(op => JSON.stringify(op)))
      const latest = readQueue()
      if (latest) writeQueue({ ...latest, ops: latest.ops.filter(op => !done.has(JSON.stringify(op))) })
      const left = readQueue()?.ops.length ?? 0
      if (left) scheduleFlush(SYNC_DELAY)
      return left === 0
    })().finally(() => {
      flushing = null
    })
    return flushing
  }

  /** Before signing out: send what is waiting, then leave nothing of the account's on this device */
  async function prepareSignOut() {
    clearTimeout(flushTimer)
    flushTimer = undefined
    await flush()
    writeQueue(null)
  }

  function markReady() {
    load()
    ready.value = true
  }

  // ── Bookmarks ──

  // Every ayah on screen asks, so lookups go through a set that follows each change to the list
  const bookmarkKeys = computed(() => new Set(bookmarks.value.map(b => b.key)))

  function hasBookmark(key: string) {
    return ready.value && bookmarkKeys.value.has(key)
  }

  function toggleBookmark(entry: Omit<Bookmark, 'at'>) {
    load()
    const index = bookmarks.value.findIndex(b => b.key === entry.key)
    if (index >= 0) {
      bookmarks.value.splice(index, 1)
      enqueue({ method: 'DELETE', path: bookmarkPath(entry.key) })
    }
    else {
      const bookmark = { ...entry, at: Date.now() }
      bookmarks.value.unshift(bookmark)
      enqueue({ method: 'PUT', path: bookmarkPath(entry.key), body: bookmark })
      listAdd('bookmark')
    }
  }

  /** Bookmarks the place in this colour and mood, or changes them if it is already bookmarked */
  function setBookmark(entry: Omit<Bookmark, 'at' | 'color' | 'icon' | 'note'>, style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string; surah?: number; ayah?: number; pinned?: true }) {
    load()
    const existing = bookmarks.value.find(b => b.key === entry.key)
    const bookmark = existing ? Object.assign(existing, style) : { ...entry, ...style, at: Date.now() }
    if (!existing) {
      bookmarks.value.unshift(bookmark)
      listAdd('bookmark')
    }
    enqueue({ method: 'PUT', path: bookmarkPath(entry.key), body: { ...bookmark } })
  }

  function removeBookmark(key: string) {
    load()
    bookmarks.value = bookmarks.value.filter(b => b.key !== key)
    enqueue({ method: 'DELETE', path: bookmarkPath(key) })
  }

  // ── Recently read ──

  function recordRecent(entry: Omit<RecentEntry, 'at'>) {
    load()
    const list = recent.value.filter(r => r.key !== entry.key)
    // Turning through the Mushaf updates the reading in place under its first key: the account has no
    // per-entry delete for recent, so a new key per page would leave every page turned behind there
    const key = continuesReading(list[0], entry) ? list.shift()!.key : entry.key
    const latest = { ...entry, key, at: Date.now() }
    list.unshift(latest)
    recent.value = list.slice(0, RECENT_LIMIT)
    enqueue({ method: 'PUT', path: recentPath(key), body: latest })
  }

  function clearRecent() {
    load()
    recent.value = []
    enqueue({ method: 'DELETE', path: '/reader/recent' })
  }

  // ── Memorise ──

  function isMemorising(page: number) {
    return ready.value && memorise.value.some(m => m.page === page)
  }

  function toggleMemorise(page: number) {
    load()
    if (memorise.value.some(m => m.page === page)) {
      removeMemorise(page)
      return
    }
    const entry = { page, at: Date.now() }
    memorise.value.unshift(entry)
    enqueue({ method: 'PUT', path: `/reader/memorise/${page}`, body: entry })
    listAdd('memorise')
  }

  function removeMemorise(page: number) {
    load()
    memorise.value = memorise.value.filter(m => m.page !== page)
    enqueue({ method: 'DELETE', path: `/reader/memorise/${page}` })
  }

  /** The guided session reached the end of a page */
  function markMemorised(page: number) {
    load()
    let entry = memorise.value.find(m => m.page === page)
    if (entry) entry.doneAt = Date.now()
    else memorise.value.unshift(entry = { page, at: Date.now(), doneAt: Date.now() })
    enqueue({ method: 'PUT', path: `/reader/memorise/${page}`, body: { ...entry } })
  }

  return {
    bookmarks,
    recent,
    memorise,
    ready,
    markReady,
    hasBookmark,
    toggleBookmark,
    setBookmark,
    removeBookmark,
    recordRecent,
    clearRecent,
    isMemorising,
    toggleMemorise,
    removeMemorise,
    markMemorised,
    flush,
    prepareSignOut,
  }
})

function bookmarkPath(key: string) {
  return `/reader/bookmarks/${encodeURIComponent(key)}`
}

function recentPath(key: string) {
  return `/reader/recent/${encodeURIComponent(key)}`
}
