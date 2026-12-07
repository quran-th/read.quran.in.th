<script setup lang="ts">
/**
 * Bookmarks on a page of the Mushaf or the bilingual book. The button in the page's top corner bookmarks
 * the page (a heart by default) and opens a picker for its mood icon and colour. The reader's bookmarks (the same list as the ayah bookmarks in verse reading) also
 * show as coloured index tabs standing on the paper's top edge, outside it (`tabsTo`): the ones nearest
 * this page, one per page, more shaded the deeper they sit in the book from here.
 *
 * Both modes keep the page bookmark under the Mushaf page (`p:N`), since a book page and a Mushaf page are
 * the same place in the Quran. The mode it was set in decides where the library's link opens.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useMushafStore } from '~/stores/mushafStore'
import { BOOKMARK_COLORS, BOOKMARK_ICONS, BOOKMARK_NOTE_MAX, bookmarkColor, bookmarkHex, useLibraryStore, type Bookmark, type BookmarkColor, type BookmarkIcon } from '~/stores/libraryStore'

const props = defineProps<{
  /** Mushaf page number; no control while it is unknown */
  page?: number
  side: 'left' | 'right'
  mode: 'mushaf' | 'book'
  /** The book page's first ayah, so a book bookmark opens on the same spread */
  surah?: number
  ayah?: number
  /** Marks the control the reader tour points at */
  tour?: boolean
  /** Distance from the outer edge, when the default would lay the tabs over the text */
  inset?: string
  /**
   * On a two-page spread, like a real book: the left page holds the tabs still ahead (later pages, RTL),
   * the right page those already passed. A single page shows the nearest either way.
   */
  stack?: 'ahead' | 'behind'
  /** Where the tabs go: a strip above the paper, outside its clipping. No tabs without one */
  tabsTo?: string
  /**
   * The paper edge the tabs stand on. A full-bleed single page has no room above it, so its tabs stand
   * on the outer side edge instead (odd pages are right-hand pages, even pages left)
   */
  tabsEdge?: 'top' | 'left' | 'right'
}>()

const library = useLibraryStore()
const mushaf = useMushafStore()
const key = computed(() => (props.page ? `p:${props.page}` : ''))
const current = computed(() => (key.value && library.ready ? library.bookmarks.find(b => b.key === key.value) : undefined))
const pickerOpen = ref(false)

/** The tab whose note is showing: hovering or a long press reads it, a click or short tap opens the page */
const revealed = ref<number | null>(null)
let pressTimer: ReturnType<typeof setTimeout> | undefined
let pressRevealed = false

watch(() => props.page, () => {
  pickerOpen.value = false
  revealed.value = null
})

function closeNote(e: PointerEvent) {
  if (!(e.target as Element | null)?.closest('[data-tab-note]')) revealed.value = null
}

watch(revealed, (page) => {
  if (page === null) document.removeEventListener('pointerdown', closeNote)
  else document.addEventListener('pointerdown', closeNote)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeNote)
  clearTimeout(pressTimer)
})

function reveal(tab: Tab) {
  if (tab.note) revealed.value = tab.page
}

function hide(tab: Tab) {
  if (revealed.value === tab.page) revealed.value = null
}

function pressStart(e: PointerEvent, tab: Tab) {
  if (e.pointerType === 'mouse' || !tab.note) return
  pressRevealed = false
  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => {
    pressRevealed = true
    revealed.value = tab.page
    navigator.vibrate?.(10)
  }, 450)
}

function pressEnd() {
  clearTimeout(pressTimer)
}

/** Capture phase, ahead of the link's own handler: the tap that ended a long press only shows the note */
function swallowPressClick(e: MouseEvent) {
  if (!pressRevealed) return
  pressRevealed = false
  e.preventDefault()
  e.stopPropagation()
}

function saveNote(e: Event) {
  const note = (e.target as HTMLTextAreaElement).value.trim().slice(0, BOOKMARK_NOTE_MAX)
  if (note !== (current.value?.note ?? '')) save({ note: note || undefined })
}

interface Tab {
  page: number
  hex: string
  icon?: BookmarkIcon
  /** An ayah bookmarked in verse reading is labelled with its surah:ayah */
  label?: string
  /** surah:ayah where the tab leads, shown when the tabs are wide enough */
  position?: string
  note?: string
  to: RouteLocationRaw
  /** 0 on this page, rising to 1 for a tab far into the book */
  depth: number
}

function linkTo(b: Bookmark): RouteLocationRaw {
  if (props.mode === 'book') {
    return { path: `/page/${b.page}`, query: { mode: 'book', ...(b.surah && b.ayah ? { ayah: `${b.surah}:${b.ayah}` } : {}) } }
  }
  return `/page/${b.page}`
}

const tabs = computed<Tab[]>(() => {
  const page = props.page
  if (!page || !library.ready) return []
  // One tab per page, in the colour of its newest bookmark (the list is newest first)
  const byPage = new Map<number, Bookmark>()
  for (const b of library.bookmarks) {
    if (!byPage.has(b.page)) byPage.set(b.page, b)
  }
  const nearest = [...byPage.values()]
    .filter(b => props.stack === 'ahead' ? b.page >= page : props.stack === 'behind' ? b.page <= page : true)
    .sort((a, b) => Math.abs(a.page - page) - Math.abs(b.page - page))
    .slice(0, props.stack ? 4 : 5)
  // Nearest first: by the spine on a spread, so the stack runs outward the way the pages do
  return nearest.map(b => ({
    page: b.page,
    hex: bookmarkHex(bookmarkColor(b)),
    icon: b.icon ?? 'heart',
    note: b.note,
    label: b.kind === 'ayah' && b.surah && b.ayah ? `${b.surah}:${b.ayah}` : undefined,
    position: b.surah && b.ayah ? `${b.surah}:${b.ayah}` : mushaf.getPageVerseKeys(b.page)[0],
    to: linkTo(b),
    depth: Math.min(1, Math.abs(b.page - page) / 40),
  }))
})

// A lone tab is wide and easy to hit; each added tab narrows them all so the stack stays tidy
// Scaled by --tab-scale: touch screens get bigger tabs to read and hit
const tabWidth = computed(() => `calc(${Math.max(36, 80 - (tabs.value.length - 1) * 12)}px * var(--tab-scale, 1))`)
// Wide tabs (one or two on a side) have room for the surah:ayah beside the icon
const roomy = computed(() => tabs.value.length <= 2)

const edge = computed(() => props.tabsEdge ?? 'top')

function tabStyle(tab: Tab) {
  const shade = 0.02 + tab.depth * 0.22
  // Darker where the tab meets the paper
  const toward = edge.value === 'top' ? 'top' : edge.value === 'right' ? 'left' : 'right'
  return {
    [edge.value === 'top' ? 'width' : 'height']: tabWidth.value,
    backgroundColor: tab.hex,
    backgroundImage: `linear-gradient(to ${toward}, rgb(40 28 16 / ${shade + 0.06}), rgb(40 28 16 / ${shade * 0.5}))`,
    boxShadow: `0 -1px ${2 + tab.depth * 3}px rgb(60 45 25 / ${0.12 + tab.depth * 0.18})`,
  }
}

/** The page's first ayah, so the tab can show where it leads and a book bookmark opens on the same spread */
function firstAyah(): { surah?: number; ayah?: number } {
  if (props.mode === 'book') return props.surah && props.ayah ? { surah: props.surah, ayah: props.ayah } : {}
  const [surah, ayah] = (mushaf.getPageVerseKeys(props.page!)[0] ?? '').split(':').map(Number)
  return surah && ayah ? { surah, ayah } : {}
}

function save(style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string }) {
  if (!props.page) return
  library.setBookmark({
    key: key.value,
    kind: 'page',
    page: props.page,
    mode: props.mode,
    ...firstAyah(),
  }, style)
}

/** One tap bookmarks the page as a heart; the picker that opens lets the reader change its mood (which brings its own colour) and colour */
function toggleOpen() {
  if (!pickerOpen.value && !current.value) save({ icon: 'heart', color: 'rose' })
  pickerOpen.value = !pickerOpen.value
}

function remove() {
  library.removeBookmark(key.value)
  pickerOpen.value = false
}
</script>

<template>
  <div
    v-if="page"
    class="tab-anchor pointer-events-none absolute inset-y-0 z-[25]"
    :class="side === 'left' ? 'left-(--ribbon-inset)' : 'right-(--ribbon-inset)'"
    :style="inset ? { '--ribbon-inset': inset } : undefined"
  >
    <button
      type="button"
      :data-tour="tour ? 'bookmark' : undefined"
      :aria-label="current ? `ปรับที่คั่นหน้า ${page}` : `คั่นหน้า ${page}`"
      aria-haspopup="true"
      :aria-expanded="pickerOpen"
      class="group pointer-events-auto absolute top-0 left-1/2 flex h-11 w-11 -translate-x-1/2 cursor-pointer items-start justify-center pt-2 outline-none"
      @click="toggleOpen"
    >
      <!-- The mood icon lives on the page's tab; here it is just the bookmark, filled in its colour once set -->
      <svg
        aria-hidden="true"
        class="h-5 w-4 transition-opacity duration-150 group-focus-visible:opacity-100"
        :class="current ? '' : 'text-ink-muted opacity-45 group-hover:opacity-90'"
        :style="current ? { color: bookmarkHex(bookmarkColor(current)) } : undefined"
        viewBox="0 0 16 20"
        :fill="current ? 'currentColor' : 'none'"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
      >
        <path d="M3 1.5h10v17l-5-3.6-5 3.6z" />
      </svg>
    </button>

    <template v-if="pickerOpen">
      <div class="pointer-events-auto fixed inset-0 z-[1]" aria-hidden="true" @click="pickerOpen = false" />
      <div
        role="group"
        :aria-label="`ที่คั่นหน้า ${page}`"
        class="pointer-events-auto absolute top-11 z-[2] w-max rounded-2xl bg-paper-pill p-2 shadow-menu"
        :class="side === 'left' ? 'left-0' : 'right-0'"
        @keydown.esc="pickerOpen = false"
      >
        <p class="px-1 pb-1 text-[11px] text-ink-muted">เลือกสัญลักษณ์ และสีที่คั่น</p>
        <div class="grid grid-cols-4 gap-0.5">
          <button
            v-for="m in BOOKMARK_ICONS"
            :key="m.key"
            type="button"
            :aria-pressed="(current?.icon ?? 'heart') === m.key"
            class="flex h-12 w-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] text-ink-muted hover:bg-paper-tint"
            :class="(current?.icon ?? 'heart') === m.key ? 'bg-paper-tint text-ink' : ''"
            @click="save({ icon: m.key, color: m.color })"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: bookmarkHex(m.color) }">
              <ReadingBookmarkIcon :name="m.key" solid class="h-3.5 w-3.5" />
            </span>
            {{ m.label }}
          </button>
        </div>
        <div class="mt-1.5 grid grid-cols-5 justify-items-center gap-0.5">
          <button
            v-for="c in BOOKMARK_COLORS"
            :key="c.key"
            type="button"
            :aria-label="`สี${c.label}`"
            :aria-pressed="(current && bookmarkColor(current)) === c.key"
            class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
            @click="save({ color: c.key })"
          >
            <span
              class="block h-5 w-5 rounded-full transition-transform"
              :class="(current && bookmarkColor(current)) === c.key ? 'scale-110 ring-2 ring-offset-2 ring-offset-paper-pill' : 'hover:scale-110'"
              :style="{ background: c.hex, '--tw-ring-color': c.hex }"
            />
          </button>
        </div>
        <textarea
          v-if="current"
          :value="current.note ?? ''"
          :maxlength="BOOKMARK_NOTE_MAX"
          rows="2"
          placeholder="โน้ตสั้น ๆ ถึงตัวเอง"
          aria-label="โน้ตของที่คั่นนี้"
          class="mt-2 block w-full resize-none rounded-xl bg-paper-tint px-3 py-2 text-[13px] leading-relaxed text-ink outline-none placeholder:text-ink-muted/70 focus:ring-2 focus:ring-sage-600/30"
          @change="saveNote"
        />
        <button
          v-if="current"
          type="button"
          class="mt-1 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[12px] font-medium text-ink-muted hover:bg-paper-tint hover:text-ink"
          @click="remove"
        >
          <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13.6 3.7a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L9.8 21" /><path d="M22 21H7" /><path d="m5.5 11.8 6.7 6.7" /></svg>
          เอาที่คั่นออก
        </button>
      </div>
    </template>

    <Teleport v-if="tabsTo" :to="tabsTo" defer>
      <TransitionGroup
        tag="ol"
        :aria-label="side === 'left' ? 'ที่คั่นหน้าถัดไป' : 'ที่คั่นหน้าก่อนหน้า'"
        class="flex gap-1 [@media(pointer:coarse)]:[--tab-scale:1.15]"
        :class="edge === 'top' ? ['items-end', side === 'left' ? 'flex-row-reverse' : ''] : ['flex-col', edge === 'right' ? 'items-end' : 'items-start']"
        enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
        leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
        enter-from-class="translate-y-2 opacity-0"
        leave-to-class="translate-y-2 opacity-0"
      >
        <li
          v-for="tab in tabs"
          :key="tab.page"
          class="relative"
          :data-tab-note="tab.note ? '' : undefined"
          @mouseenter="reveal(tab)"
          @mouseleave="hide(tab)"
          @click.capture="swallowPressClick"
        >
          <NuxtLink
            :to="tab.to"
            :aria-label="`${tab.label ? `ไปอายะห์ ${tab.label}` : `ไปหน้า ${tab.page}`}${tab.note ? ` โน้ต: ${tab.note}` : ''}`"
            :aria-current="tab.page === page ? 'page' : undefined"
            class="pointer-events-auto flex select-none [-webkit-touch-callout:none] items-center justify-center text-[calc(11px*var(--tab-scale,1))] leading-none font-medium tabular-nums text-[rgb(40_30_20/0.72)] transition-[height,width]"
            :class="edge === 'top'
              ? ['rounded-t-[8px] px-2', tab.page === page ? 'h-[calc(24px*var(--tab-scale,1))]' : 'h-[calc(20px*var(--tab-scale,1))] hover:h-[calc(22px*var(--tab-scale,1))]']
              : ['flex-col py-2', edge === 'right' ? 'rounded-l-[8px]' : 'rounded-r-[8px]', tab.page === page ? 'w-6' : 'w-5 hover:w-[22px]']"
            :style="tabStyle(tab)"
                        @focus="reveal(tab)"
            @blur="hide(tab)"
            @pointerdown="pressStart($event, tab)"
            @pointerup="pressEnd"
            @pointercancel="pressEnd"
            @pointerleave="pressEnd"
            @contextmenu="tab.note && $event.preventDefault()"
          >
            <ReadingBookmarkIcon :name="tab.icon" solid class="h-[1.2em] w-[1.2em] shrink-0" />
            <span v-if="roomy && edge === 'top'" class="relative top-px ml-1 block leading-none">{{ tab.position ?? tab.page }}</span>
            <span v-else-if="roomy" class="mt-1 block leading-none [writing-mode:vertical-rl]">{{ tab.position ?? tab.page }}</span>
          </NuxtLink>
          <Transition
            enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
            leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
            enter-from-class="-translate-y-1 opacity-0"
            leave-to-class="-translate-y-1 opacity-0"
          >
            <div
              v-if="tab.note && revealed === tab.page"
              aria-hidden="true"
              class="pointer-events-auto absolute z-30 w-56 rounded-2xl bg-paper-pill px-3.5 py-3 text-left shadow-menu"
              :class="edge === 'top' ? ['top-full mt-1.5', side === 'left' ? 'right-0' : 'left-0'] : ['top-0', edge === 'right' ? 'right-full mr-1.5' : 'left-full ml-1.5']"
            >
              <div class="flex items-start gap-2">
                <span class="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)]" :style="{ backgroundColor: tab.hex }">
                  <ReadingBookmarkIcon :name="tab.icon" solid class="h-3 w-3" />
                </span>
                <p class="min-w-0 text-[13px] leading-relaxed whitespace-pre-line text-ink">{{ tab.note }}</p>
              </div>
              <p class="mt-1.5 pl-7 text-[11px] text-ink-muted">
                <span class="[@media(hover:hover)_and_(pointer:fine)]:hidden">แตะ</span><span class="hidden [@media(hover:hover)_and_(pointer:fine)]:inline">คลิก</span>ที่คั่นเพื่อเปิด{{ tab.label ? `อายะห์ ${tab.label}` : `หน้า ${tab.page}` }} →
              </p>
            </div>
          </Transition>
        </li>
      </TransitionGroup>
    </Teleport>
  </div>
</template>

<style scoped>
.tab-anchor {
  /* Scales with the page, which follows the screen height on tablets and its width on phones */
  --ribbon-w: clamp(18px, min(2.4svh, 5vw), 26px);
  --ribbon-inset: calc(var(--ribbon-w) * 0.7);
  width: var(--ribbon-w);
}
</style>
