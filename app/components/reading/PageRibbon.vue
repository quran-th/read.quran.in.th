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
import { bookmarkColor, bookmarkHex, DEFAULT_BOOKMARK_COLOR, useLibraryStore, type Bookmark, type BookmarkColor, type BookmarkIcon } from '~/stores/libraryStore'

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
const editor = ref<{ saveNote: () => void } | null>(null)

/** Escape closes the picker before the note loses focus, so the note is saved here */
function closePicker() {
  editor.value?.saveNote()
  pickerOpen.value = false
}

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
  /** 0 on this page, rising to 1 for a tab far across the book */
  distance: number
}

function linkTo(b: Bookmark): RouteLocationRaw {
  if (props.mode === 'book') {
    return { path: `/page/${b.page}`, query: { mode: 'book', ...(b.surah && b.ayah ? { ayah: `${b.surah}:${b.ayah}` } : {}) } }
  }
  return `/page/${b.page}`
}

/** How much a tab at the far end loses of its fill, and of its icon, which has to stay readable */
const FILL_FADE_PERCENT = 65
const ICON_FADE = 0.3
/** Logarithmic, so near tabs still differ from each other and the fade carries on across the whole Mushaf */
const FARTHEST_PAGES = 400
function distanceTo(pages: number) {
  return Math.min(1, Math.log1p(pages) / Math.log1p(FARTHEST_PAGES))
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
    position: (b.kind === 'ayah' || b.mode === 'book' || b.pinned) && b.surah && b.ayah ? `${b.surah}:${b.ayah}` : mushaf.getPageVerseKeys(b.page)[0],
    to: linkTo(b),
    distance: distanceTo(Math.abs(b.page - page)),
  }))
})

// A lone tab is wide and easy to hit; each added tab narrows them all so the stack stays tidy
// Scaled by --tab-scale: touch screens get bigger tabs to read and hit
const tabWidth = computed(() => `calc(${Math.max(36, 80 - (tabs.value.length - 1) * 12)}px * var(--tab-scale, 1))`)
// Wide tabs (one or two on a side) have room for the surah:ayah beside the icon
const roomy = computed(() => tabs.value.length <= 2)

const edge = computed(() => props.tabsEdge ?? 'top')

/** The page whose bookmark was just added, here or on an ayah; its tab springs up, which tabs arriving with a page turn don't */
const justAdded = ref<number | null>(null)
watch(() => (library.ready ? library.bookmarks.length : -1), (count, before) => {
  // The list is newest first
  justAdded.value = before >= 0 && count === before + 1 ? library.bookmarks[0]!.page : null
})
watch(() => props.page, () => (justAdded.value = null))

/** Out of the flow a leaving tab would fall to the row's start; this keeps it in place while the others close up */
function holdPlace(el: Element) {
  const tab = el as HTMLElement
  const list = tab.parentElement!
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = tab
  // The list shrinks toward the side its strip is packed to, and down onto the paper, so the tab is pinned from there
  if (getComputedStyle(list.parentElement!).justifyContent.endsWith('end')) tab.style.right = `${list.offsetWidth - offsetLeft - offsetWidth}px`
  else tab.style.left = `${offsetLeft}px`
  if (edge.value === 'top') tab.style.bottom = `${list.offsetHeight - offsetTop - offsetHeight}px`
  else tab.style.top = `${offsetTop}px`
}

function tabStyle(tab: Tab) {
  return {
    [edge.value === 'top' ? 'width' : 'height']: tabWidth.value,
    // A deep version of the tab's own colour
    color: `oklch(from ${tab.hex} 0.38 0.12 h)`,
    backgroundColor: `color-mix(in srgb, ${tab.hex} ${Math.round(100 - tab.distance * FILL_FADE_PERCENT)}%, transparent)`,
  }
}

/** The page's first ayah, so the tab can show where it leads and a book bookmark opens on the same spread */
function firstAyah(): { surah?: number; ayah?: number } {
  if (props.mode === 'book') return props.surah && props.ayah ? { surah: props.surah, ayah: props.ayah } : {}
  const [surah, ayah] = (mushaf.getPageVerseKeys(props.page!)[0] ?? '').split(':').map(Number)
  return surah && ayah ? { surah, ayah } : {}
}

/** Ayahs on the Mushaf page the reader may pin the bookmark to; the book keeps its own spread's ayah there */
const pageAyahs = computed(() => {
  if (!props.page || props.mode !== 'mushaf') return []
  return mushaf.getPageVerseKeys(props.page).map((k) => {
    const [surah, ayah] = k.split(':').map(Number)
    return { surah: surah!, ayah: ayah! }
  })
})

function save(style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string; surah?: number; ayah?: number; pinned?: true }) {
  if (!props.page) return
  library.setBookmark({
    key: key.value,
    kind: 'page',
    page: props.page,
    mode: props.mode,
    // A Mushaf page bookmark has no ayah until the reader picks one
    ...(props.mode === 'book' ? firstAyah() : {}),
  }, style)
}

/** One tap bookmarks the page as a heart; the picker that opens lets the reader change its mood (which brings its own colour) and colour */
function toggleOpen() {
  if (pickerOpen.value) return closePicker()
  if (!current.value) save({ icon: 'heart', color: DEFAULT_BOOKMARK_COLOR })
  pickerOpen.value = true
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
      <!-- Keyed by page, so the ribbon drops in when a bookmark is set, not when a turn lands on a bookmarked page -->
      <svg
        :key="page"
        aria-hidden="true"
        class="h-5 w-4 transition-[opacity,color] duration-200 motion-reduce:transition-none group-focus-visible:opacity-100"
        :class="current ? '' : 'text-ink-muted opacity-45 group-hover:opacity-90'"
        :style="current ? { color: bookmarkHex(bookmarkColor(current)) } : undefined"
        viewBox="0 0 16 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linejoin="round"
      >
        <path d="M3 1.5h10v17l-5-3.6-5 3.6z" />
        <Transition
          enter-from-class="[clip-path:inset(0_0_100%_0)]"
          enter-to-class="[clip-path:inset(0)]"
          leave-from-class="[clip-path:inset(0)]"
          leave-to-class="[clip-path:inset(0_0_100%_0)]"
          enter-active-class="transition-[clip-path] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
          leave-active-class="transition-[clip-path] duration-200 ease-in motion-reduce:transition-none"
        >
          <path v-if="current" fill="currentColor" stroke="none" d="M3 1.5h10v17l-5-3.6-5 3.6z" />
        </Transition>
      </svg>
    </button>

    <div v-if="pickerOpen" class="pointer-events-auto fixed inset-0 z-[1]" aria-hidden="true" @click="closePicker" />
    <!-- Grows out of the ribbon it hangs from -->
    <Transition
      enter-from-class="scale-90 opacity-0"
      leave-to-class="scale-95 opacity-0"
      enter-active-class="transition-[scale,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      leave-active-class="pointer-events-none! transition-[scale,opacity] duration-150 ease-in motion-reduce:transition-none"
    >
      <div
        v-if="pickerOpen"
        role="group"
        :aria-label="`ที่คั่นหน้า ${page}`"
        class="pointer-events-auto absolute top-11 z-[2] w-max rounded-2xl bg-paper-pill p-2 shadow-menu"
        :class="side === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'"
        @keydown.esc="closePicker"
      >
        <ReadingBookmarkEditor ref="editor" variant="paper" :bookmark="current" :page-ayahs="pageAyahs" @save="save" @remove="remove" />
      </div>
    </Transition>

    <Teleport v-if="tabsTo" :to="tabsTo" defer>
      <TransitionGroup
        tag="ol"
        :aria-label="side === 'left' ? 'ที่คั่นหน้าถัดไป' : 'ที่คั่นหน้าก่อนหน้า'"
        class="relative flex gap-1 [@media(pointer:coarse)]:[--tab-scale:1.15]"
        :class="edge === 'top' ? ['items-end', side === 'left' ? 'flex-row-reverse' : ''] : ['flex-col', edge === 'right' ? 'items-end' : 'items-start']"
        enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
        leave-active-class="absolute! transition duration-150 ease-in motion-reduce:transition-none"
        enter-from-class="translate-y-2 opacity-0"
        leave-to-class="translate-y-2 opacity-0"
        move-class="transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
        @before-leave="holdPlace"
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
            class="pointer-events-auto flex select-none [-webkit-touch-callout:none] items-center justify-center text-[calc(11px*var(--tab-scale,1))] leading-none font-medium tabular-nums transition-[height,width]"
            :class="[tab.page === justAdded && ['tab-new', edge === 'top' ? 'origin-bottom' : edge === 'right' ? 'tab-new-side origin-right' : 'tab-new-side origin-left'], ...edge === 'top'
              ? ['rounded-t-[8px] px-2', tab.page === page ? 'h-[calc(24px*var(--tab-scale,1))]' : 'h-[calc(20px*var(--tab-scale,1))] hover:h-[calc(22px*var(--tab-scale,1))]']
              : ['flex-col py-2', edge === 'right' ? 'rounded-l-[8px]' : 'rounded-r-[8px]', tab.page === page ? 'w-6' : 'w-5 hover:w-[22px]']]"
            :style="tabStyle(tab)"
            @focus="reveal(tab)"
            @blur="hide(tab)"
            @pointerdown="pressStart($event, tab)"
            @pointerup="pressEnd"
            @pointercancel="pressEnd"
            @pointerleave="pressEnd"
            @contextmenu="tab.note && $event.preventDefault()"
          >
            <ReadingBookmarkIcon :name="tab.icon" solid class="tab-icon h-[1.2em] w-[1.2em] shrink-0" :style="{ opacity: 1 - tab.distance * ICON_FADE }" />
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

/* Stretched from the paper's edge rather than moved, so no gap opens under the tab as it overshoots */
@media (prefers-reduced-motion: no-preference) {
  .tab-new {
    animation: tab-rise 0.5s cubic-bezier(0.32, 0.72, 0, 1) both;
  }
  .tab-new-side {
    animation-name: tab-rise-side;
  }
  .tab-new .tab-icon {
    animation: tab-icon-pop 0.45s ease-out 0.16s both;
  }
}
@keyframes tab-rise {
  from { scale: 1 0; }
  55% { scale: 1 1.35; }
  to { scale: 1 1; }
}
@keyframes tab-rise-side {
  from { scale: 0 1; }
  55% { scale: 1.35 1; }
  to { scale: 1 1; }
}
@keyframes tab-icon-pop {
  from { scale: 0; }
  55% { scale: 1.35; }
  to { scale: 1; }
}
</style>
