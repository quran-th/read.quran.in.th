<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useAccountStore } from '~/stores/accountStore'
import { bookmarkColor, bookmarkHex, useLibraryStore, type BookmarkIcon } from '~/stores/libraryStore'
import { useQuranStore } from '~/stores/quranStore'

interface Props {
  open: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const library = useLibraryStore()
const account = useAccountStore()
const isDev = import.meta.dev
const signingOut = ref(false)
const copied = ref<boolean | null>(null)

async function signOut() {
  signingOut.value = true
  await account.signOut(library.prepareSignOut)
  signingOut.value = false
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  }
  catch {
    // Some in-app browsers block the Clipboard API
    const area = document.createElement('textarea')
    area.value = text
    area.readOnly = true
    area.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

async function copyLink() {
  copied.value = await copyText(account.shareableUrl())
}
const quranStore = useQuranStore()

type Tab = 'bookmarks' | 'recent' | 'memorise'
const tabs: { key: Tab; label: string }[] = [
  { key: 'bookmarks', label: 'ที่คั่นหน้า' },
  { key: 'recent', label: 'อ่านล่าสุด' },
  { key: 'memorise', label: 'ท่องจำ' },
]
const tab = ref<Tab>('bookmarks')

function surahName(id?: number) {
  const name = id ? quranStore.surahs.find(s => s.id === id)?.name_thai : undefined
  return name ? `ซูเราะห์${name}` : `ซูเราะห์ที่ ${id}`
}

function formatDate(at: number) {
  return new Date(at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

function formatWhen(at: number) {
  const date = new Date(at)
  const today = new Date()
  const time = date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === today.toDateString() ? `วันนี้ ${time} น.` : formatDate(at)
}

interface Row {
  key: string
  title: string
  detail: string
  to: RouteLocationRaw
}

const bookmarkRows = computed<(Row & { hex: string; icon?: BookmarkIcon })[]>(() =>
  library.bookmarks.map(b => ({ ...bookmarkRow(b), hex: bookmarkHex(bookmarkColor(b)), icon: b.icon })),
)

function bookmarkRow(b: (typeof library.bookmarks)[number]): Row {
    if (b.kind === 'ayah') {
      return { key: b.key, title: `${surahName(b.surah)} อายะห์ ${b.ayah}`, detail: `${b.surah}:${b.ayah} · หน้า ${b.page}`, to: `/${b.surah}/${b.ayah}` }
    }
    if (b.mode === 'book' && b.surah && b.ayah) {
      const isPage = b.key.startsWith('p:')
      return {
        key: b.key,
        title: isPage ? `หน้า ${b.page}` : `${surahName(b.surah)} อายะห์ ${b.ayah}`,
        detail: isPage ? `สองภาษา · ${surahName(b.surah)} อายะห์ ${b.ayah}` : `สองภาษา · หน้า ${b.page}`,
        to: { path: `/page/${b.page}`, query: { mode: 'book', ayah: `${b.surah}:${b.ayah}` } },
      }
    }
    return { key: b.key, title: `หน้า ${b.page}`, detail: 'มุศฮัฟ', to: `/page/${b.page}` }
}

const recentRows = computed<Row[]>(() =>
  library.recent.map((r) => {
    const when = formatWhen(r.at)
    if (r.kind === 'page') {
      return { key: r.key, title: `หน้า ${r.page}`, detail: `${r.mode === 'book' ? 'สองภาษา' : 'มุศฮัฟ'} · ${when}`, to: { path: r.path, query: r.query } }
    }
    return { key: r.key, title: surahName(r.surah), detail: `${r.ayah ? `อายะห์ ${r.ayah} · ` : ''}${when}`, to: r.path }
  }),
)

const memoriseRows = computed(() =>
  library.memorise.map(m => ({
    page: m.page,
    done: !!m.doneAt,
    detail: m.doneAt ? `ท่องครบหน้าเมื่อ ${formatDate(m.doneAt)}` : `เพิ่มเมื่อ ${formatDate(m.at)}`,
  })),
)

const empty = {
  bookmarks: { title: 'ยังไม่มีที่คั่นหน้า', body: 'แตะไอคอนที่คั่นข้างอายะห์ หรือที่มุมบนของหน้ามุศฮัฟ แล้วกลับมาอ่านต่อจากตรงนี้ได้' },
  recent: { title: 'ยังไม่มีรายการอ่าน', body: 'ซูเราะห์และหน้ามุศฮัฟที่คุณเปิดอ่านจะมาอยู่ที่นี่ ให้กลับไปอ่านต่อได้ทันที' },
  memorise: { title: 'ยังไม่มีหน้าท่องจำ', body: 'เปิดโหมดท่องจำในหน้ามุศฮัฟ แล้วเพิ่มหน้าที่คุณกำลังท่องไว้ในรายการนี้' },
}

const closeButton = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    if (quranStore.surahs.length === 0) quranStore.fetchSurahs()
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    closeButton.value?.focus({ preventScroll: true })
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
      <div class="absolute inset-0 bg-[rgba(40,32,20,0.28)]" aria-hidden="true" @click="emit('close')" />
      <!-- A bottom sheet on phones; a full-height sheet on the right from tablet up -->
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        class="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-[20px] bg-paper-pill pb-[env(safe-area-inset-bottom)] text-ink shadow-[0_-8px_24px_rgba(60,45,25,0.12)] md:inset-x-auto md:inset-y-0 md:right-0 md:max-h-none md:w-[380px] md:rounded-none md:rounded-l-[20px] md:pb-0 md:shadow-menu"
      >
        <div class="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-[#cdc6b8] md:hidden" aria-hidden="true" />
        <div class="flex shrink-0 items-start gap-3 pt-2 pr-2 pl-5 md:pt-4">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
            <h2 id="library-title" class="text-base font-semibold text-ink">คลังของฉัน</h2>
            <span class="text-xs leading-relaxed text-ink-muted">{{ account.signedIn ? 'ซิงก์กับบัญชีแล้ว เปิดเครื่องไหนก็เจอรายการเดียวกัน' : 'เก็บไว้ในอุปกรณ์นี้' }}</span>
          </div>
          <button
            ref="closeButton"
            type="button"
            aria-label="ปิด"
            class="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-icon hover:bg-paper-tint"
            @click="emit('close')"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </div>

        <div role="tablist" aria-label="รายการในคลังของฉัน" class="mx-4 mt-3 grid shrink-0 grid-cols-3 gap-1 rounded-[10px] bg-paper-tray p-[3px]">
          <button
            v-for="t in tabs"
            :id="`library-tab-${t.key}`"
            :key="t.key"
            type="button"
            role="tab"
            :aria-selected="tab === t.key"
            aria-controls="library-tabpanel"
            class="h-8 cursor-pointer rounded-lg text-[13px] font-medium transition-colors"
            :class="tab === t.key ? 'bg-paper-pill text-ink shadow-pill' : 'text-ink-muted hover:text-ink'"
            @click="tab = t.key"
          >
            {{ t.label }}
          </button>
        </div>

        <div
          id="library-tabpanel"
          role="tabpanel"
          :aria-labelledby="`library-tab-${tab}`"
          class="scrollbar-dot min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-4"
        >
          <template v-if="tab === 'bookmarks'">
            <ul v-if="bookmarkRows.length" class="space-y-0.5">
              <li v-for="row in bookmarkRows" :key="row.key" class="flex items-center gap-1 rounded-xl hover:bg-paper-tint">
                <NuxtLink :to="row.to" class="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2.5 pl-2" @click="emit('close')">
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: row.hex }" aria-hidden="true">
                    <ReadingBookmarkIcon :name="row.icon" solid class="h-3.5 w-3.5" />
                  </span>
                  <span class="flex min-w-0 flex-col">
                    <span class="truncate text-sm font-medium text-ink">{{ row.title }}</span>
                    <span class="truncate text-xs tabular-nums text-ink-muted">{{ row.detail }}</span>
                  </span>
                </NuxtLink>
                <button
                  type="button"
                  :aria-label="`เอา${row.title}ออกจากที่คั่นหน้า`"
                  class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:text-ink"
                  @click="library.removeBookmark(row.key)"
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                </button>
              </li>
            </ul>
            <div v-else class="px-3 py-8 text-center">
              <ReadingEmptyArt kind="bookmarks" />
              <p class="mt-3 text-sm font-medium text-ink">{{ empty.bookmarks.title }}</p>
              <p class="mx-auto mt-1 max-w-[280px] text-xs leading-relaxed text-ink-muted">{{ empty.bookmarks.body }}</p>
            </div>
          </template>

          <template v-else-if="tab === 'recent'">
            <template v-if="recentRows.length">
              <ul class="space-y-0.5">
                <li v-for="row in recentRows" :key="row.key">
                  <NuxtLink :to="row.to" class="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-paper-tint" @click="emit('close')">
                    <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-tint text-ink-icon" aria-hidden="true">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                    </span>
                    <span class="flex min-w-0 flex-col">
                      <span class="truncate text-sm font-medium text-ink">{{ row.title }}</span>
                      <span class="truncate text-xs tabular-nums text-ink-muted">{{ row.detail }}</span>
                    </span>
                  </NuxtLink>
                </li>
              </ul>
              <div class="mt-2 flex justify-center">
                <button
                  type="button"
                  class="h-9 cursor-pointer rounded-lg px-3 text-[13px] font-medium text-ink-muted hover:bg-paper-tint hover:text-ink"
                  @click="library.clearRecent()"
                >
                  ล้างประวัติการอ่าน
                </button>
              </div>
            </template>
            <div v-else class="px-3 py-8 text-center">
              <ReadingEmptyArt kind="recent" />
              <p class="mt-3 text-sm font-medium text-ink">{{ empty.recent.title }}</p>
              <p class="mx-auto mt-1 max-w-[280px] text-xs leading-relaxed text-ink-muted">{{ empty.recent.body }}</p>
            </div>
          </template>

          <template v-else>
            <ul v-if="memoriseRows.length" class="space-y-0.5">
              <li v-for="row in memoriseRows" :key="row.page" class="flex items-center gap-1 rounded-xl hover:bg-paper-tint">
                <NuxtLink :to="`/page/${row.page}`" class="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2.5 pl-2" @click="emit('close')">
                  <span
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                    :class="row.done ? 'bg-sage-600 text-white' : 'bg-sage-wash text-sage-600'"
                    aria-hidden="true"
                  >
                    <svg v-if="row.done" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                    <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M4 9h16" /><path d="M4 15h16" /></svg>
                  </span>
                  <span class="flex min-w-0 flex-col">
                    <span class="truncate text-sm font-medium tabular-nums text-ink">หน้า {{ row.page }}</span>
                    <span class="truncate text-xs tabular-nums text-ink-muted">{{ row.detail }}</span>
                  </span>
                </NuxtLink>
                <button
                  type="button"
                  :aria-label="`เอาหน้า ${row.page} ออกจากรายการท่องจำ`"
                  class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:text-ink"
                  @click="library.removeMemorise(row.page)"
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                </button>
              </li>
            </ul>
            <div v-else class="px-3 py-8 text-center">
              <ReadingEmptyArt kind="memorise" />
              <p class="mt-3 text-sm font-medium text-ink">{{ empty.memorise.title }}</p>
              <p class="mx-auto mt-1 max-w-[280px] text-xs leading-relaxed text-ink-muted">{{ empty.memorise.body }}</p>
            </div>
          </template>
        </div>

        <div class="shrink-0 px-3 pt-1 pb-4">
          <div v-if="!account.loading" class="mb-2 rounded-2xl bg-paper-tint px-4 py-3.5">
            <template v-if="account.signedIn">
              <p class="flex items-center gap-2 text-sm font-medium text-ink">
                <svg class="h-4 w-4 shrink-0 text-sage-600" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                ซิงก์กับบัญชี LINE แล้ว
              </p>
              <div class="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper-pill px-3 py-2.5">
                <p class="min-w-0 text-xs leading-relaxed text-ink-muted">เมื่อออกจากระบบ รายการจะหายจากเครื่องนี้ แต่ยังอยู่ในบัญชี</p>
                <button
                  type="button"
                  :disabled="signingOut"
                  class="h-9 shrink-0 cursor-pointer rounded-full bg-paper-tint px-4 text-[13px] font-medium text-ink hover:bg-paper-tray disabled:opacity-60"
                  @click="signOut"
                >
                  ออกจากระบบ
                </button>
              </div>
              <a
                href="https://quran.in.th/learn/qiraati"
                class="mt-2 inline-flex items-center gap-1 px-1 py-1 text-xs text-ink-muted underline decoration-ink-muted/40 underline-offset-2 hover:text-ink"
              >
                จัดการหรือลบบัญชีที่ quran.in.th/learn
                <svg class="h-3 w-3" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7" /><path d="M8 7h9v9" /></svg>
              </a>
            </template>
            <template v-else-if="account.inApp">
              <p class="text-sm font-medium text-ink">เปิดใน Safari หรือ Chrome ก่อนเข้าสู่ระบบ</p>
              <p class="mt-1 text-xs leading-relaxed text-ink-muted">เบราว์เซอร์ในแอปอย่าง LINE หรือ Messenger เข้าสู่ระบบได้ไม่สมบูรณ์ คัดลอกลิงก์ไปเปิดในเบราว์เซอร์ของมือถือ</p>
              <button
                type="button"
                class="mt-3 h-10 w-full cursor-pointer rounded-full bg-sage-600 text-[13px] font-medium text-white"
                @click="copyLink"
              >
                {{ copied === null ? 'คัดลอกลิงก์' : copied ? 'คัดลอกแล้ว นำไปเปิดใน Safari หรือ Chrome' : 'คัดลอกไม่ได้ กดค้างที่ลิงก์ด้านล่าง' }}
              </button>
              <p v-if="copied === false" class="mt-2 break-all select-all rounded-xl bg-paper-pill px-3 py-2 text-center text-xs text-ink-muted">{{ account.shareableUrl() }}</p>
            </template>
            <template v-else>
              <p class="text-xs leading-relaxed text-ink-muted">เข้าสู่ระบบ แล้วที่คั่นหน้า รายการอ่าน และหน้าท่องจำจะตามไปทุกเครื่องที่คุณใช้</p>
              <p v-if="account.failed" class="mt-1.5 text-xs text-[#a13a2c]">เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง</p>
              <!-- LINE branding: #06C755 base, LINE's own icon, white text, 10%/30% black overlay on hover/press -->
              <button
                type="button"
                class="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-full bg-[#06c755] pr-3 text-sm font-semibold text-white hover:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.1)] active:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.3)]"
                @click="account.signIn()"
              >
                <img src="/line-icon.png" alt="" width="44" height="44" class="h-11 w-11 shrink-0">
                <span>เข้าสู่ระบบด้วย LINE</span>
              </button>
              <button
                v-if="isDev && account.devLogin"
                type="button"
                class="mt-2 h-10 w-full cursor-pointer rounded-full bg-paper-pill text-[13px] text-ink-muted"
                @click="account.signInDev()"
              >
                เข้าสู่ระบบทดสอบ (เฉพาะเครื่องนักพัฒนา)
              </button>
            </template>
          </div>
          <div
            v-for="soon in ['บันทึก', 'แผนการท่อง']"
            :key="soon"
            aria-disabled="true"
            class="flex h-11 items-center justify-between rounded-xl px-2 text-sm text-ink-muted"
          >
            <span>{{ soon }}</span>
            <span class="rounded-full bg-paper-tint px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">เร็ว ๆ นี้</span>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
