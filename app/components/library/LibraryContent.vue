<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { isStandalone, useAccountStore, type Provider } from '~/stores/accountStore'
import { useLibraryStore } from '~/stores/libraryStore'
import { useQuranStore } from '~/stores/quranStore'

const props = defineProps<{ initialTab?: 'bookmarks' | 'recent' | 'memorise' }>()
const emit = defineEmits<{ navigate: [] }>()

const library = useLibraryStore()
const account = useAccountStore()
const quranStore = useQuranStore()
const isDev = import.meta.dev
const signingOut = ref(false)
const copied = ref<boolean | null>(null)

const standalone = ref(false)
onMounted(() => {
  standalone.value = isStandalone()
})
const NAMES: Record<Provider, string> = { google: 'Google', line: 'LINE' }
function providerName(p: Provider) {
  return NAMES[p]
}
// Which sign-ins are linked is not known while offline; the provider the name came from stands in
const signInProviders = computed<Provider[]>(() =>
  account.linked.length ? account.linked : account.profile?.provider ? [account.profile.provider] : [])
const pictureFailed = ref(false)
watch(() => account.profile?.picture, () => {
  pictureFailed.value = false
})
const missing = computed(() => {
  if (account.linked.length !== 1) return null
  const other = account.linked[0] === 'google' ? 'line' : 'google'
  return account.enabled[other] ? other : null
})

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
const tab = ref<Tab>(props.initialTab ?? 'bookmarks')

function selectTab(value: string | number) {
  const next = tabs.find(t => t.value === value)
  if (next) tab.value = next.value
}

function formatDate(at: number) {
  return new Date(at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
}

const { bookmarkRow, recentRow } = useLibraryRows()
const bookmarkRows = computed(() => library.bookmarks.map(bookmarkRow))
const recentRows = computed(() => library.recent.map(recentRow))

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

    <div :id="`library-panel-${tab}`" class="scrollbar-dot scrollbar-ui min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-4" role="tabpanel" :aria-labelledby="`library-tab-${tab}`">
      <template v-if="tab === 'bookmarks'">
        <ul v-if="bookmarkRows.length" class="flex flex-col gap-0.5 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-6">
          <li v-for="row in bookmarkRows" :key="row.key" class="flex items-center rounded-2xl pl-2 hover:bg-surface active:bg-surface-2">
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
          <ul class="flex flex-col gap-0.5 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-6">
            <li v-for="row in recentRows" :key="row.key" class="rounded-2xl px-2 hover:bg-surface active:bg-surface-2">
              <NuxtLink :to="row.to" class="flex min-h-[60px] items-center gap-3 py-2" @click="emit('navigate')">
                <span class="flex w-11 shrink-0 justify-center">
                  <UiPageBadge v-if="row.badge.kind === 'page'" :number="row.badge.n" aria-hidden="true" />
                  <UiSurahBadge v-else :number="row.badge.kind === 'number' ? row.badge.n : 0" :size="36" aria-hidden="true" />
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
        <ul v-if="memoriseRows.length" class="flex flex-col gap-0.5 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-6">
          <li v-for="row in memoriseRows" :key="row.page" class="flex items-center rounded-2xl pl-2 hover:bg-surface active:bg-surface-2">
            <NuxtLink :to="`/page/${row.page}`" class="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2" @click="emit('navigate')">
              <span class="flex w-11 shrink-0 justify-center">
                <UiPageBadge :number="row.page" aria-hidden="true" />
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

      <p class="mt-3 px-1 text-xs text-fg-muted">บันทึกและแผนการท่องจะมาในเร็ว ๆ นี้</p>
    </div>

    <div class="shrink-0 px-5 pt-1 pb-4">
      <div v-if="!account.loading" class="mb-2 rounded-2xl bg-surface px-4 py-3">
        <template v-if="account.signedIn">
          <div class="flex items-center gap-3">
            <img
              v-if="account.profile?.picture && !pictureFailed"
              :src="account.profile.picture"
              alt=""
              referrerpolicy="no-referrer"
              class="size-9 shrink-0 rounded-full bg-accent-tint object-cover"
              @error="pictureFailed = true"
            >
            <span v-else class="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-tint text-sm font-semibold text-accent" aria-hidden="true">
              <template v-if="account.profile">{{ [...account.profile.name][0] }}</template>
              <svg v-else class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
            </span>
            <div class="min-w-0">
              <p class="truncate text-sm leading-snug font-medium">{{ account.profile?.name ?? 'บัญชีของคุณ' }}</p>
              <p v-if="signInProviders.length" class="flex flex-wrap items-center gap-x-1.5 text-xs leading-snug text-fg-muted">
                เข้าสู่ระบบด้วย
                <template v-for="(p, i) in signInProviders" :key="p">
                  <span v-if="i" aria-hidden="true">และ</span>
                  <span class="inline-flex items-center gap-1"><ProviderMark :provider="p" />{{ providerName(p) }}</span>
                </template>
              </p>
            </div>
          </div>
          <div v-if="missing && !standalone" class="mt-2 flex items-center justify-between gap-3">
            <p class="min-w-0 text-xs leading-relaxed text-fg-muted">เชื่อมบัญชี {{ providerName(missing) }} เพิ่ม เพื่อให้เข้าสู่ระบบได้ทั้งสองวิธีและยังเป็นบัญชีเดียวกัน</p>
            <button
              type="button"
              class="min-h-11 shrink-0 rounded-full bg-canvas px-4 text-[13px] font-medium shadow-seg focus-visible:outline-2 focus-visible:outline-accent"
              @click="account.link(missing)"
            >
              เชื่อม {{ providerName(missing) }}
            </button>
          </div>
          <div class="mt-2 flex items-center justify-between gap-3">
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
          <p class="mt-1 text-xs leading-relaxed text-fg-muted">ชื่อและรูปแสดงบนเครื่องนี้เท่านั้น เราไม่เก็บไว้ที่เซิร์ฟเวอร์</p>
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
          <p class="text-sm font-medium">เก็บที่คั่นหน้าไว้กับบัญชี</p>
          <p class="mt-1 text-xs leading-relaxed text-pretty text-fg-muted">เลือกเข้าสู่ระบบด้วย Google หรือ LINE เพื่อเก็บที่คั่นหน้า รายการที่อ่านล่าสุด และหน้าที่ท่องจำไว้กับบัญชี สามารถเปิดอ่านต่อจากเครื่องไหนก็ได้</p>
          <p v-if="account.failed" class="mt-1.5 text-xs text-danger">เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง</p>
          <SignInButtons class="mt-3" />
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
