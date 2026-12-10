<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useAccountStore } from '~/stores/accountStore'
import { bookmarkColor, bookmarkHex, useLibraryStore } from '~/stores/libraryStore'
import { useQuranStore } from '~/stores/quranStore'

const emit = defineEmits<{ navigate: [] }>()

const library = useLibraryStore()
const account = useAccountStore()
const quranStore = useQuranStore()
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

type Tab = 'bookmarks' | 'recent' | 'memorise'
const tabs: { value: Tab; label: string }[] = [
  { value: 'bookmarks', label: 'ที่คั่นหน้า' },
  { value: 'recent', label: 'อ่านล่าสุด' },
  { value: 'memorise', label: 'ท่องจำ' },
]
const tab = ref<Tab>('bookmarks')

function selectTab(value: string | number) {
  const next = tabs.find(t => t.value === value)
  if (next) tab.value = next.value
}

function surahName(id?: number) {
  const name = id ? quranStore.surahs.find(s => s.id === id)?.name_thai : undefined
  return name ? `ซูเราะห์${name}` : `ซูเราะห์ที่ ${id}`
}

function formatDate(at: number) {
  return new Date(at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

type Badge = { kind: 'ayah'; key: string } | { kind: 'number'; n: number } | { kind: 'page' }

interface Row {
  key: string
  title: string
  detail: string
  to: RouteLocationRaw
  badge: Badge
}

function bookmarkRow(b: (typeof library.bookmarks)[number]): Row {
  if (b.kind === 'ayah') {
    return { key: b.key, title: `${surahName(b.surah)} อายะห์ ${b.ayah}`, detail: `หน้า ${b.page}`, to: `/${b.surah}/${b.ayah}`, badge: { kind: 'ayah', key: `${b.surah}:${b.ayah}` } }
  }
  if (b.mode === 'book' && b.surah && b.ayah) {
    const isPage = b.key.startsWith('p:')
    return {
      key: b.key,
      title: isPage ? `หน้า ${b.page}` : `${surahName(b.surah)} อายะห์ ${b.ayah}`,
      detail: isPage ? `สองภาษา · ${surahName(b.surah)} อายะห์ ${b.ayah}` : `สองภาษา · หน้า ${b.page}`,
      to: { path: `/page/${b.page}`, query: { mode: 'book', ayah: `${b.surah}:${b.ayah}` } },
      badge: isPage ? { kind: 'number', n: b.page } : { kind: 'ayah', key: `${b.surah}:${b.ayah}` },
    }
  }
  return { key: b.key, title: `หน้า ${b.page}`, detail: 'มุศฮัฟ', to: `/page/${b.page}`, badge: { kind: 'number', n: b.page } }
}

const bookmarkRows = computed(() =>
  library.bookmarks.map(b => ({ ...bookmarkRow(b), hex: bookmarkHex(bookmarkColor(b)), icon: b.icon })),
)

const recentRows = computed<Row[]>(() =>
  library.recent.map((r) => {
    const when = relativeThai(r.at)
    if (r.kind === 'page') {
      return { key: r.key, title: `หน้า ${r.page}`, detail: `${r.mode === 'book' ? 'สองภาษา' : 'มุศฮัฟ'} · ${when}`, to: { path: r.path, query: r.query }, badge: { kind: 'page' } }
    }
    return { key: r.key, title: surahName(r.surah), detail: `${r.ayah ? `อายะห์ ${r.ayah} · ` : ''}${when}`, to: r.path, badge: { kind: 'number', n: r.surah ?? 0 } }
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

onMounted(() => {
  if (quranStore.surahs.length === 0) quranStore.fetchSurahs()
})
</script>

<template>
  <div class="@container flex min-h-0 flex-1 flex-col font-sans text-fg">
    <div class="shrink-0 px-5 pt-3 md:max-w-md">
      <UiSegmented :options="tabs" :model-value="tab" aria-label="รายการในคลังของฉัน" id-prefix="library" @update:model-value="selectTab" />
    </div>

    <div :id="`library-panel-${tab}`" class="scrollbar-dot min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-4" role="tabpanel" :aria-labelledby="`library-tab-${tab}`">
      <template v-if="tab === 'bookmarks'">
        <ul v-if="bookmarkRows.length" class="@2xl:grid @2xl:grid-cols-2 @2xl:gap-x-10">
          <li v-for="row in bookmarkRows" :key="row.key" class="flex items-center border-b border-hairline">
            <NuxtLink :to="row.to" class="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2" @click="emit('navigate')">
              <span class="flex w-11 shrink-0 justify-center">
                <span class="flex size-9 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: row.hex }" aria-hidden="true">
                  <ReadingBookmarkIcon :name="row.icon" solid class="size-3.5" />
                </span>
              </span>
              <span class="flex min-w-0 flex-col">
                <span class="truncate text-[15px] font-medium">{{ row.title }}</span>
                <span class="truncate text-xs tabular-nums text-fg-muted">{{ row.detail }}</span>
              </span>
            </NuxtLink>
            <UiIconButton :aria-label="`เอา${row.title}ออกจากที่คั่นหน้า`" @click="library.removeBookmark(row.key)">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </UiIconButton>
          </li>
        </ul>
        <div v-else class="px-3 py-10 text-center">
          <p class="text-[15px] font-semibold">{{ empty.bookmarks.title }}</p>
          <p class="mx-auto mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-fg-muted">{{ empty.bookmarks.body }}</p>
        </div>
      </template>

      <template v-else-if="tab === 'recent'">
        <template v-if="recentRows.length">
          <ul class="@2xl:grid @2xl:grid-cols-2 @2xl:gap-x-10">
            <li v-for="row in recentRows" :key="row.key" class="border-b border-hairline">
              <NuxtLink :to="row.to" class="flex min-h-[60px] items-center gap-3 py-2" @click="emit('navigate')">
                <span class="flex w-11 shrink-0 justify-center">
                  <span v-if="row.badge.kind === 'page'" class="flex size-9 items-center justify-center rounded-lg bg-surface-2 text-fg-muted" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /></svg>
                  </span>
                  <UiSurahBadge v-else :number="row.badge.kind === 'number' ? row.badge.n : 0" :size="36" />
                </span>
                <span class="flex min-w-0 flex-col">
                  <span class="truncate text-[15px] font-medium">{{ row.title }}</span>
                  <span class="truncate text-xs text-fg-muted">{{ row.detail }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <div class="mt-2 flex justify-center">
            <button
              type="button"
              class="min-h-11 rounded-full px-4 text-[13px] font-medium text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
              @click="library.clearRecent()"
            >
              ล้างประวัติการอ่าน
            </button>
          </div>
        </template>
        <div v-else class="px-3 py-10 text-center">
          <p class="text-[15px] font-semibold">{{ empty.recent.title }}</p>
          <p class="mx-auto mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-fg-muted">{{ empty.recent.body }}</p>
        </div>
      </template>

      <template v-else>
        <ul v-if="memoriseRows.length" class="@2xl:grid @2xl:grid-cols-2 @2xl:gap-x-10">
          <li v-for="row in memoriseRows" :key="row.page" class="flex items-center border-b border-hairline">
            <NuxtLink :to="`/page/${row.page}`" class="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2" @click="emit('navigate')">
              <span class="flex w-11 shrink-0 justify-center">
                <span class="flex size-9 items-center justify-center rounded-lg bg-surface-2 text-fg-muted" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /></svg>
                </span>
              </span>
              <span class="flex min-w-0 flex-col">
                <span class="truncate text-[15px] font-medium tabular-nums">หน้า {{ row.page }}</span>
                <span class="truncate text-xs tabular-nums" :class="row.done ? 'text-accent' : 'text-fg-muted'">{{ row.detail }}</span>
              </span>
            </NuxtLink>
            <UiIconButton :aria-label="`เอาหน้า ${row.page} ออกจากรายการท่องจำ`" @click="library.removeMemorise(row.page)">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </UiIconButton>
          </li>
        </ul>
        <div v-else class="px-3 py-10 text-center">
          <p class="text-[15px] font-semibold">{{ empty.memorise.title }}</p>
          <p class="mx-auto mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-fg-muted">{{ empty.memorise.body }}</p>
        </div>
      </template>

      <div
        v-for="soon in ['บันทึก', 'แผนการท่อง']"
        :key="soon"
        aria-disabled="true"
        class="mt-2 flex min-h-11 items-center justify-between px-1 text-sm text-fg-muted"
      >
        <span>{{ soon }}</span>
        <UiTagPill>เร็ว ๆ นี้</UiTagPill>
      </div>
    </div>

    <div class="shrink-0 px-5 pt-1 pb-4">
      <div v-if="!account.loading" class="mb-2 rounded-2xl bg-surface px-4 py-3.5">
        <template v-if="account.signedIn">
          <p class="flex items-center gap-2 text-sm font-medium">
            <svg class="size-4 shrink-0 text-accent" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            ซิงก์กับบัญชี LINE แล้ว
          </p>
          <div class="mt-3 flex items-center justify-between gap-3">
            <p class="min-w-0 text-xs leading-relaxed text-fg-muted">เมื่อออกจากระบบ รายการจะหายจากเครื่องนี้ แต่ยังอยู่ในบัญชี</p>
            <button
              type="button"
              :disabled="signingOut"
              class="min-h-11 shrink-0 rounded-full bg-canvas px-4 text-[13px] font-medium shadow-seg disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent"
              @click="signOut"
            >
              ออกจากระบบ
            </button>
          </div>
        </template>
        <template v-else-if="account.inApp">
          <p class="text-sm font-medium">เปิดใน Safari หรือ Chrome ก่อนเข้าสู่ระบบ</p>
          <p class="mt-1 text-xs leading-relaxed text-fg-muted">เบราว์เซอร์ในแอปอย่าง LINE หรือ Messenger เข้าสู่ระบบได้ไม่สมบูรณ์ คัดลอกลิงก์ไปเปิดในเบราว์เซอร์ของมือถือ</p>
          <button
            type="button"
            class="mt-3 min-h-11 w-full rounded-full bg-fg text-[13px] font-medium text-canvas focus-visible:outline-2 focus-visible:outline-accent"
            @click="copyLink"
          >
            {{ copied === null ? 'คัดลอกลิงก์' : copied ? 'คัดลอกแล้ว นำไปเปิดใน Safari หรือ Chrome' : 'คัดลอกไม่ได้ กดค้างที่ลิงก์ด้านล่าง' }}
          </button>
          <p v-if="copied === false" class="mt-2 break-all select-all rounded-xl bg-canvas px-3 py-2 text-center text-xs text-fg-muted">{{ account.shareableUrl() }}</p>
        </template>
        <template v-else>
          <p class="text-xs leading-relaxed text-fg-muted">เข้าสู่ระบบ แล้วที่คั่นหน้า รายการอ่าน และหน้าท่องจำจะตามไปทุกเครื่องที่คุณใช้</p>
          <p v-if="account.failed" class="mt-1.5 text-xs text-danger">เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง</p>
          <!-- LINE branding: #06C755 base, LINE's own icon, white text, 10%/30% black overlay on hover/press -->
          <button
            type="button"
            class="mt-3 flex h-11 w-full items-center justify-center gap-1 overflow-hidden rounded-full bg-[#06c755] pr-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent hover:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.1)] active:shadow-[inset_0_0_0_999px_rgb(0_0_0/0.3)]"
            @click="account.signIn()"
          >
            <img src="/line-icon.png" alt="" width="44" height="44" class="size-11 shrink-0">
            <span>เข้าสู่ระบบด้วย LINE</span>
          </button>
          <button
            v-if="isDev && account.devLogin"
            type="button"
            class="mt-2 min-h-11 w-full rounded-full bg-canvas text-[13px] text-fg-muted shadow-seg"
            @click="account.signInDev()"
          >
            เข้าสู่ระบบทดสอบ (เฉพาะเครื่องนักพัฒนา)
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
