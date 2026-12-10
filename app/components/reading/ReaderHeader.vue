<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { LAYOUT_INFO } from "~/composables/useReaderTour";
import { useSpreadMode } from "~/composables/useSpreadMode";

type SpreadMode = "mushaf" | "book";

interface Props {
  mode: SpreadMode;
  translationOn: boolean;
  page: number;
  /** The spread's second page */
  pageEnd?: number;
  surahName?: string;
  juz?: number;
  showTranslationToggle?: boolean;
  indexOpen?: boolean;
  /** The memorisation button only belongs on the Mushaf layer */
  showHifz?: boolean;
  hifzOn?: boolean;
  /** Bilingual verse route for the page; below the spread, where book mode can't run, สองภาษา goes there */
  bilingualTo?: string;
}

const props = withDefaults(defineProps<Props>(), {
  pageEnd: undefined,
  surahName: undefined,
  juz: undefined,
  showTranslationToggle: true,
  indexOpen: false,
  showHifz: false,
  hifzOn: false,
  bilingualTo: undefined,
});

const emit = defineEmits<{
  "update:mode": [mode: SpreadMode];
  "toggle-translation": [];
  listen: [];
  report: [];
  settings: [];
  "toggle-index": [];
  hifz: [];
  library: [];
  bookmarks: [];
  goto: [];
}>();

const modeOptions = [
  { value: "book", label: "สองภาษา" },
  { value: "mushaf", label: "มุศฮัฟ" },
];

const isSpread = useSpreadMode();
const router = useRouter();

function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
}

// UiSegmented focuses the picked tab; after a click that tab would then take the reader's
// arrow-key page turns, so a pointer pick lets go of focus. Keyboard picks keep it.
let pointerPick = false;

// Book mode needs the two-page spread; narrower screens read bilingually on the verse route
function pickMode(value: string | number) {
  if (pointerPick) nextTick(() => (document.activeElement as HTMLElement | null)?.blur());
  pointerPick = false;
  if (value === "mushaf") emit("update:mode", "mushaf");
  else if (isSpread.value) emit("update:mode", "book");
  else if (props.bilingualTo) navigateTo(props.bilingualTo);
}

// Shared so the floating player can step aside while the menu is open
const menuOpen = useState("reader-menu-open", () => false);
const menuRoot = ref<HTMLElement | null>(null);
const menuTrigger = ref<HTMLElement | null>(null);

// The phone toolbar is this page's bottom nav: the player bar, UpdateBar and banners stack above it
const toolbar = ref<HTMLElement | null>(null);
const { navClearance } = useBottomStack();
let toolbarObserver: ResizeObserver | null = null;

function pickMenuItem(event: "report" | "settings") {
  menuOpen.value = false;
  if (event === "report") emit("report");
  else emit("settings");
}

function handleOutsideClick(e: MouseEvent) {
  if (menuOpen.value && menuRoot.value && !menuRoot.value.contains(e.target as Node)) {
    menuOpen.value = false;
  }
}

function menuItems() {
  return Array.from(menuRoot.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
}

watch(menuOpen, async (isOpen) => {
  if (!isOpen) return;
  await nextTick();
  menuItems()[0]?.focus();
});

function handleMenuKeydown(e: KeyboardEvent) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const items = menuItems();
  const index = items.indexOf(document.activeElement as HTMLElement);
  const step = e.key === "ArrowDown" ? 1 : -1;
  items[(index + step + items.length) % items.length]?.focus();
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && menuOpen.value) {
    menuOpen.value = false;
    menuTrigger.value?.focus();
  }
}

// A clicked button would keep focus, and the reader's arrow-key page turns then make
// Chrome paint a keyboard focus ring on it. Clicks don't take focus; Tab still does.
function keepFocusOffButtons(e: MouseEvent) {
  if ((e.target as HTMLElement).closest("button")) e.preventDefault();
}

onMounted(() => {
  if (toolbar.value) {
    // Hidden from tablet up, where offsetHeight reads 0
    toolbarObserver = new ResizeObserver(() => {
      navClearance.value = toolbar.value?.offsetHeight ?? 0;
    });
    toolbarObserver.observe(toolbar.value);
  }
  document.addEventListener("click", handleOutsideClick);
  document.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  toolbarObserver?.disconnect();
  navClearance.value = 0;
  menuOpen.value = false;
  document.removeEventListener("click", handleOutsideClick);
  document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <!-- `contents`: the top bar and the phone toolbar are both items of the page's column, and the tour still finds every button under <header> -->
  <header class="contents font-sans text-fg" @mousedown="keepFocusOffButtons">
    <!-- Same 64px bar as the verse reader's ReaderTopBar from tablet up -->
    <div class="relative z-30 shrink-0 border-b border-line bg-canvas/96 md:h-16">
      <div class="flex items-center gap-1 p-2 md:h-full md:gap-2 md:px-4 md:py-0 desk:gap-3 desk:px-6">
        <a
          href="/"
          aria-label="กลับ"
          class="flex size-11 shrink-0 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent md:hidden"
          @click.prevent="goBack"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
        </a>
        <!-- The surah index needs room beside the sheet, so it only exists on the spread; a single page reaches it from the title -->
        <button
          type="button"
          data-tour="index"
          aria-label="สารบัญ"
          :aria-pressed="indexOpen"
          class="hidden size-11 shrink-0 items-center justify-center rounded-xl text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent spread:inline-flex"
          :class="indexOpen && 'bg-surface-2'"
          @click="emit('toggle-index')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <NuxtLink
          to="/"
          aria-label="หน้าแรก"
          class="-mx-1.5 hidden h-11 shrink-0 items-center gap-2.5 rounded-xl px-2.5 text-[17px] font-bold text-fg focus-visible:outline-2 focus-visible:outline-accent md:flex"
        >
          <UiLogo :size="26" />
          <span class="hidden whitespace-nowrap desk:inline" aria-hidden="true">อัลกุรอานแปลไทย</span>
        </NuxtLink>
        <button
          type="button"
          class="flex min-w-0 flex-1 flex-col items-start py-1 text-left leading-[1.35] focus-visible:outline-2 focus-visible:outline-accent md:max-w-[340px] md:flex-initial md:rounded-xl md:px-3 md:transition-colors md:hover:bg-surface-2"
          aria-label="ไปที่หน้า ซูเราะห์ หรืออายะห์"
          @click="emit('goto')"
        >
          <span class="flex max-w-full items-center gap-1 text-base font-bold">
            <span class="truncate">หน้า {{ page }}<template v-if="pageEnd">–{{ pageEnd }}</template><template v-if="surahName"> · {{ surahName }}</template></span>
            <svg class="shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </span>
          <span v-if="juz" class="max-w-full truncate text-xs text-fg-muted">ญุซ {{ juz }}</span>
        </button>

        <div class="hidden min-w-0 flex-1 justify-center md:flex">
          <NuxtLink
            to="/search"
            class="hidden h-[42px] w-full max-w-[440px] items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent desk:flex"
          >
            <svg class="shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span class="truncate">ค้นหาซูเราะห์ อายะห์ หัวข้อ หรือคำ</span>
          </NuxtLink>
        </div>
        <NuxtLink
          to="/search"
          class="hidden h-11 shrink-0 items-center gap-2 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent spread:flex desk:hidden"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          ค้นหา
        </NuxtLink>
        <!-- A portrait tablet has no room for the search pill beside the Mushaf tools -->
        <UiIconButton to="/search" aria-label="ค้นหา" class="shrink-0 text-fg spread:hidden desk:hidden">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </UiIconButton>

        <div data-tour="mode" class="group relative hidden w-[184px] shrink-0 md:block" @pointerdown="pointerPick = true">
          <UiSegmented
            aria-label="รูปแบบการอ่าน"
            aria-describedby="layout-info"
            size="lg"
            :model-value="mode"
            :options="modeOptions"
            @update:model-value="pickMode"
          />
          <!-- Hover waits a beat so passing over the switch doesn't flash the card -->
          <div
            id="layout-info"
            role="tooltip"
            class="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-[300px] space-y-3 rounded-2xl bg-canvas p-4 text-left opacity-0 shadow-[0_8px_24px_rgba(17,20,24,0.12)] transition-[opacity,visibility] duration-150 motion-reduce:transition-none mouse:group-hover:visible mouse:group-hover:opacity-100 mouse:group-hover:delay-500 group-has-[:focus-visible]:visible group-has-[:focus-visible]:opacity-100"
          >
            <div v-for="key in (['book', 'mushaf'] as const)" :key="key">
              <p class="text-sm font-semibold text-fg">{{ LAYOUT_INFO[key].title }}</p>
              <p class="mt-1 break-keep text-[13px] leading-relaxed text-fg-muted">{{ LAYOUT_INFO[key].body }}</p>
            </div>
          </div>
        </div>

        <!-- Single-page tablets can hide the pane to read a full Mushaf page; the spread keeps its layout -->
        <button
          v-if="showTranslationToggle"
          type="button"
          data-tour="translation"
          aria-label="คำแปล"
          title="คำแปล"
          :aria-pressed="translationOn"
          class="hidden size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent md:inline-flex spread:hidden"
          :class="translationOn ? 'bg-accent-tint text-accent' : 'text-fg hover:bg-surface-2'"
          @click="emit('toggle-translation')"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" /></svg>
        </button>
        <button
          v-if="showHifz"
          type="button"
          data-tour="hifz"
          aria-label="โหมดท่องจำ"
          title="ท่องจำ"
          :aria-pressed="hifzOn"
          class="hidden h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex wide:w-auto wide:px-3"
          @click="emit('hifz')"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><template v-if="hifzOn"><rect x="4.5" y="3.5" width="15" height="5.5" fill="#facc15" fill-opacity="0.45" stroke="none" /><rect x="4.5" y="9" width="15" height="6" fill="#4ade80" fill-opacity="0.45" stroke="none" /><rect x="4.5" y="15" width="15" height="5.5" fill="#60a5fa" fill-opacity="0.45" stroke="none" /></template><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M4 9h16" /><path d="M4 15h16" /></svg>
          <span class="hidden text-sm font-medium wide:inline" aria-hidden="true">ท่องจำ</span>
        </button>
        <button
          type="button"
          data-tour="listen"
          aria-label="ฟังหน้านี้"
          title="ฟัง"
          class="hidden h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex wide:w-auto wide:px-3"
          @click="emit('listen')"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
          <span class="hidden text-sm font-medium wide:inline" aria-hidden="true">ฟัง</span>
        </button>
        <button
          type="button"
          data-tour="report"
          aria-label="แจ้งข้อผิดพลาด"
          title="แจ้งข้อผิดพลาด"
          class="hidden size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex"
          @click="emit('report')"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4" /><path d="M4 4h13l-2 4 2 4H4" /></svg>
        </button>
        <UiIconButton data-tour="settings" aria-label="ตั้งค่าการอ่าน" class="shrink-0 text-[17px] font-bold text-fg" @click="emit('settings')">
          <span aria-hidden="true">กก</span>
        </UiIconButton>
        <button
          type="button"
          data-tour="library"
          aria-label="คลังของฉัน"
          title="คลังของฉัน"
          class="hidden size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex"
          @click="emit('library')"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
        </button>
      </div>
    </div>

    <!-- Phone: the toggle sits under the header, as on the verse reader -->
    <div data-tour="mode" class="relative z-20 shrink-0 bg-canvas px-5 py-2 md:hidden">
      <UiSegmented
        aria-label="รูปแบบการอ่าน"
        size="md"
        model-value="mushaf"
        :options="modeOptions"
        @update:model-value="pickMode"
      />
    </div>

    <!-- Phone toolbar: the Mushaf tools stay at the bottom, in thumb reach -->
    <div ref="toolbar" class="shrink-0 border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] max-md:order-last md:hidden">
      <div ref="menuRoot" class="relative flex h-14 items-center justify-around px-1.5">
        <button
          v-if="showTranslationToggle"
          type="button"
          data-tour="translation"
          aria-label="คำแปล"
          :aria-pressed="translationOn"
          class="flex size-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent"
          :class="translationOn ? 'bg-accent-tint text-accent' : 'text-fg'"
          @click="emit('toggle-translation')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" /></svg>
        </button>
        <button
          v-if="showHifz"
          type="button"
          data-tour="hifz"
          aria-label="โหมดท่องจำ"
          :aria-pressed="hifzOn"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('hifz')"
        >
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><template v-if="hifzOn"><rect x="4.5" y="3.5" width="15" height="5.5" fill="#facc15" fill-opacity="0.45" stroke="none" /><rect x="4.5" y="9" width="15" height="6" fill="#4ade80" fill-opacity="0.45" stroke="none" /><rect x="4.5" y="15" width="15" height="5.5" fill="#60a5fa" fill-opacity="0.45" stroke="none" /></template><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M4 9h16" /><path d="M4 15h16" /></svg>
        </button>
        <button
          type="button"
          data-tour="listen"
          aria-label="ฟังหน้านี้"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('listen')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
        </button>
        <!-- Phones have no room for page tabs; the bookmarks open as a list, nearest page first -->
        <button
          type="button"
          aria-label="ที่คั่นหน้า"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('bookmarks')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" /></svg>
        </button>
        <button
          type="button"
          data-tour="library"
          aria-label="คลังของฉัน"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('library')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
        </button>
        <button
          ref="menuTrigger"
          type="button"
          data-tour="menu"
          aria-label="เมนูเพิ่มเติม"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="menuOpen = !menuOpen"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>
        </button>
        <div
          v-if="menuOpen"
          role="menu"
          class="absolute right-1.5 bottom-full z-30 mb-1 w-[220px] rounded-2xl bg-canvas p-1.5 shadow-[0_8px_24px_rgba(17,20,24,0.14)]"
          @keydown="handleMenuKeydown"
        >
          <button
            type="button"
            role="menuitem"
            class="flex h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm text-fg hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
            @click="pickMenuItem('report')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4" /><path d="M4 4h13l-2 4 2 4H4" /></svg>
            แจ้งข้อผิดพลาด
          </button>
          <button
            type="button"
            role="menuitem"
            class="flex h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm text-fg hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent"
            @click="pickMenuItem('settings')"
          >
            <span aria-hidden="true" class="w-[18px] text-center text-[13px] font-bold">กก</span>
            ตั้งค่าการอ่าน
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
