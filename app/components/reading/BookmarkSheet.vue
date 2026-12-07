<script setup lang="ts">
/**
 * Phones have no room for page tabs, so the reader's bookmarks open here from the bottom bar instead:
 * every bookmark, nearest to the page being read first.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { bookmarkColor, bookmarkHex, useLibraryStore, type BookmarkIcon } from '~/stores/libraryStore'
import { useQuranStore } from '~/stores/quranStore'

const props = defineProps<{
  open: boolean
  /** The Mushaf page being read */
  page: number
  mode: 'mushaf' | 'book'
}>()
const emit = defineEmits<{ close: [] }>()

const library = useLibraryStore()
const quranStore = useQuranStore()

function surahName(id?: number) {
  const name = id ? quranStore.surahs.find(s => s.id === id)?.name_thai : undefined
  return name ? `ซูเราะห์${name}` : `ซูเราะห์ที่ ${id}`
}

function distance(page: number) {
  const d = page - props.page
  if (d === 0) return 'หน้านี้'
  return d > 0 ? `ถัดไป ${d} หน้า` : `ย้อนไป ${-d} หน้า`
}

interface Row {
  key: string
  title: string
  detail: string
  note?: string
  hex: string
  icon: BookmarkIcon
  to: RouteLocationRaw
}

const rows = computed<Row[]>(() =>
  [...library.bookmarks]
    .sort((a, b) => Math.abs(a.page - props.page) - Math.abs(b.page - props.page) || b.at - a.at)
    .map((b) => {
      const ayah = b.surah && b.ayah ? `${b.surah}:${b.ayah}` : undefined
      const title = b.kind === 'ayah' ? `${surahName(b.surah)} อายะห์ ${b.ayah}` : `หน้า ${b.page}`
      const where = b.kind === 'ayah' ? `หน้า ${b.page}` : ayah
      const to: RouteLocationRaw = props.mode === 'book'
        ? { path: `/page/${b.page}`, query: { mode: 'book', ...(ayah ? { ayah } : {}) } }
        : `/page/${b.page}`
      return {
        key: b.key,
        title,
        detail: [where, distance(b.page)].filter(Boolean).join(' · '),
        note: b.note,
        hex: bookmarkHex(bookmarkColor(b)),
        icon: b.icon ?? 'heart',
        to,
      }
    }),
)

const closeButton = ref<HTMLElement | null>(null)

watch(() => props.open, async (isOpen) => {
  if (!isOpen) return
  if (quranStore.surahs.length === 0) quranStore.fetchSurahs()
  await nextTick()
  closeButton.value?.focus({ preventScroll: true })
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
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bookmark-sheet-title"
        class="absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-[20px] bg-paper-pill pb-[env(safe-area-inset-bottom)] text-ink shadow-[0_-8px_24px_rgba(60,45,25,0.12)]"
      >
        <div class="mx-auto mt-2 h-[5px] w-10 shrink-0 rounded-full bg-[#cdc6b8]" aria-hidden="true" />
        <div class="flex shrink-0 items-center gap-3 pt-2 pr-2 pl-5">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <h2 id="bookmark-sheet-title" class="text-base font-semibold text-ink">ที่คั่นหน้า</h2>
            <span class="text-xs text-ink-muted">ที่คั่นหน้าที่อยู่ใกล้เคียงหน้านี้</span>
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

        <div class="scrollbar-dot min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-4">
          <ul v-if="rows.length" class="space-y-0.5">
            <li v-for="row in rows" :key="row.key">
              <NuxtLink :to="row.to" class="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-paper-tint" @click="emit('close')">
                <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: row.hex }" aria-hidden="true">
                  <ReadingBookmarkIcon :name="row.icon" solid class="h-3.5 w-3.5" />
                </span>
                <span class="flex min-w-0 flex-col">
                  <span class="truncate text-sm font-medium text-ink">{{ row.title }}</span>
                  <span class="truncate text-xs tabular-nums text-ink-muted">{{ row.detail }}</span>
                  <span v-if="row.note" class="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink">{{ row.note }}</span>
                </span>
              </NuxtLink>
            </li>
          </ul>
          <div v-else class="px-3 py-8 text-center">
            <ReadingEmptyArt kind="bookmarks" />
            <p class="mt-3 text-sm font-medium text-ink">ยังไม่มีที่คั่นหน้า</p>
            <p class="mx-auto mt-1 max-w-[280px] text-xs leading-relaxed text-ink-muted">แตะไอคอนที่คั่นมุมบนของหน้า เลือกสัญลักษณ์และสี แล้วกลับมาเปิดจากตรงนี้ได้</p>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
