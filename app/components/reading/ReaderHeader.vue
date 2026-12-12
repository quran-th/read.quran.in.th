<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useRecitationStore } from "~/stores/recitationStore";
import PlayerEqualizer from "~/components/reading/player/PlayerEqualizer.vue";

interface Props {
  translationOn: boolean;
  page: number;
  /** The spread's second page */
  pageEnd?: number;
  surahName?: string;
  juz?: number;
  showTranslationToggle?: boolean;
  indexOpen?: boolean;
  hifzOn?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  pageEnd: undefined,
  surahName: undefined,
  juz: undefined,
  showTranslationToggle: true,
  indexOpen: false,
  hifzOn: false,
});

const emit = defineEmits<{
  "toggle-translation": [];
  listen: [];
  report: [];
  settings: [];
  "toggle-index": [];
  hifz: [];
  library: [];
  goto: [];
}>();

const router = useRouter();
const { openSearch } = useSearchOverlay();

// RecitationPlayerBar opens and folds the player; the listen button shows it while audio is on
const { status: recitationStatus, rangeEnded } = storeToRefs(useRecitationStore());
const playerOpen = useState("header-player-open", () => false);
const playerActive = computed(() => recitationStatus.value !== "idle");
// A mouse resting on the chip or the player holds it open; a touch would open and toggle it shut in one tap
const playerHover = useState("header-player-hover", () => false);
let openedByHover = false;
function hoverPlayer(e: PointerEvent, on: boolean) {
  if (e.pointerType !== "mouse" || !playerActive.value) return;
  playerHover.value = on;
  if (on && !playerOpen.value) {
    playerOpen.value = true;
    openedByHover = true;
  }
  if (!on) openedByHover = false;
}
// The click that follows a hover-open should not shut what the reader just saw appear
function togglePlayer() {
  // In memorising, a finished repeat goes back to the block card, the last pick still chosen
  if (props.hifzOn && rangeEnded.value) {
    playerOpen.value = false;
    playerHover.value = false;
    openedByHover = false;
    emit("listen");
    return;
  }
  if (openedByHover) openedByHover = false;
  else playerOpen.value = !playerOpen.value;
}

function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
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

const showBrand = ref(true);
let brandTimer: ReturnType<typeof setTimeout> | undefined;

onMounted(() => {
  brandTimer = setTimeout(() => (showBrand.value = false), 2500);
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
  clearTimeout(brandTimer);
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
    <!-- Same 64px bar as the verse reader's ReaderTopBar from tablet up, but with no fill: the Mushaf page is a full-screen
         reading mode and its paper surround runs up behind the bar. Nothing scrolls under it, the bar is its own row -->
    <div class="relative z-30 shrink-0 md:h-16">
      <div class="flex items-center gap-1 p-2 md:h-full md:gap-2 md:px-4 md:py-0 desk:gap-3 desk:px-6">
        <a
          href="/"
          aria-label="กลับ"
          class="flex size-11 shrink-0 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent md:hidden"
          @click.prevent="goBack"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
        </a>
        <NuxtLink
          to="/"
          aria-label="หน้าแรก"
          class="-ml-1.5 hidden h-11 shrink-0 items-center rounded-xl pl-2.5 pr-1 text-fg focus-visible:outline-2 focus-visible:outline-accent md:flex"
        >
          <UiLogo :size="26" />
        </NuxtLink>
        <button
          type="button"
          class="flex min-w-0 flex-1 flex-col items-start py-1 text-left leading-[1.35] focus-visible:outline-2 focus-visible:outline-accent md:-ml-2 md:max-w-[480px] md:flex-initial md:rounded-xl md:px-3 desk:-ml-3 md:transition-colors md:hover:bg-surface-2"
          aria-label="ไปที่หน้า ซูเราะห์ หรืออายะห์"
          @click="emit('goto')"
        >
          <!-- Opens on the site name, then slides once to the page and stays; both stay laid out so the bar never shifts -->
          <span class="grid max-w-full overflow-hidden">
            <span
              class="flex min-w-0 items-center text-[17px] font-bold transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)] [grid-area:1/1]"
              :class="showBrand ? '' : '-translate-y-full opacity-0 motion-reduce:translate-y-0'"
              aria-hidden="true"
            >
              <span class="truncate">อัลกุรอานแปลไทย</span>
            </span>
            <span
              class="flex min-w-0 flex-col items-start transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)] [grid-area:1/1]"
              :class="showBrand && 'translate-y-full opacity-0 motion-reduce:translate-y-0'"
            >
              <span class="flex max-w-full items-center gap-1 text-base font-bold">
                <span class="truncate">หน้า {{ page }}<template v-if="pageEnd">–{{ pageEnd }}</template><template v-if="surahName"> · {{ surahName }}</template></span>
                <svg class="shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </span>
              <span v-if="juz" class="max-w-full truncate text-xs text-fg-2">ญุซ {{ juz }}</span>
            </span>
          </span>
        </button>

        <div class="hidden min-w-0 flex-1 justify-center md:flex">
          <a
            href="/search"
            aria-haspopup="dialog"
            class="hidden h-[42px] w-full max-w-[440px] items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent desk:flex"
            @click="openSearch"
          >
            <svg class="shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span class="truncate">ค้นหาซูเราะห์ อายะห์ หัวข้อ หรือคำ</span>
          </a>
        </div>
        <a
          href="/search"
          aria-haspopup="dialog"
          class="hidden h-11 shrink-0 items-center gap-2 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent spread:flex desk:hidden"
          @click="openSearch"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          ค้นหา
        </a>
        <!-- A portrait tablet has no room for the search pill beside the Mushaf tools -->
        <UiIconButton aria-label="ค้นหา" aria-haspopup="dialog" class="shrink-0 text-fg spread:hidden desk:hidden" @click="openSearch()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </UiIconButton>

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
          type="button"
          data-tour="hifz"
          aria-label="โหมดท่องจำ"
          title="ท่องจำ"
          :aria-pressed="hifzOn"
          class="hidden h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex wide:w-auto wide:px-3"
          @click="emit('hifz')"
        >
          <UiHifzIcon :colored="hifzOn" :size="21" />
          <span class="hidden text-sm font-medium wide:inline" aria-hidden="true">ท่องจำ</span>
        </button>
        <!-- The player folds into this button while it plays: headphones beside a moving wave -->
        <div class="relative hidden shrink-0 md:block" @pointerenter="hoverPlayer($event, true)" @pointerleave="hoverPlayer($event, false)">
          <button
            v-if="playerActive"
            type="button"
            data-tour="listen"
            aria-label="ตัวเล่นเสียงอ่าน"
            :aria-expanded="playerOpen"
            class="flex h-11 items-center gap-2 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            :class="recitationStatus === 'playing' ? 'bg-night pr-3.5 pl-3 text-white shadow-[0_6px_18px_rgba(17,20,24,0.18)]' : 'w-11 justify-center text-fg hover:bg-surface-2'"
            @click="togglePlayer"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
            <PlayerEqualizer v-if="recitationStatus === 'playing'" playing />
          </button>
          <button
            v-else
            type="button"
            data-tour="listen"
            aria-label="ฟังหน้านี้"
            title="ฟัง"
            class="inline-flex h-11 w-11 items-center justify-center gap-1.5 rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent wide:w-auto wide:px-3"
            @click="emit('listen')"
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
            <span class="hidden text-sm font-medium wide:inline" aria-hidden="true">ฟัง</span>
          </button>
          <!-- Padding, not margin, so the pointer crosses from the chip to the player without leaving -->
          <div id="header-player" class="absolute top-full right-0 z-50 pt-2" />
        </div>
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
          <UiSettingsIcon class="text-[19px]" />
        </UiIconButton>
        <!-- Sits on the right, beside the account icon, because the index slides in on that side. A portrait tablet
             has no room for the label beside the Mushaf tools, so it shows the icon alone there -->
        <button
          type="button"
          data-tour="index"
          aria-label="ซูเราะห์"
          :aria-pressed="indexOpen"
          class="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:w-11 md:px-0 spread:w-auto spread:px-3"
          :class="indexOpen && 'bg-surface-2'"
          @click="emit('toggle-index')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          <span class="md:hidden spread:inline" aria-hidden="true">ซูเราะห์</span>
        </button>
        <button
          type="button"
          data-tour="library"
          aria-label="คลังของฉัน"
          title="คลังของฉัน"
          class="hidden size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex"
          @click="emit('library')"
        >
          <UiLibraryIcon class="text-[19px]" />
        </button>
      </div>
    </div>

    <!-- Phone toolbar: the Mushaf tools stay at the bottom, in thumb reach -->
    <div ref="toolbar" class="shrink-0 border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] max-md:order-last md:hidden">
      <div ref="menuRoot" class="relative flex h-14 items-center justify-around px-1.5">
        <!-- The player rises out of the listen button above this toolbar -->
        <div id="phone-player" class="pointer-events-none absolute inset-x-3 bottom-full z-40 mb-2 flex justify-center [&>*]:pointer-events-auto" />
        <button
          type="button"
          data-tour="library"
          aria-label="คลังของฉัน"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('library')"
        >
          <UiLibraryIcon class="text-[21px]" />
        </button>
        <button
          type="button"
          data-tour="hifz"
          aria-label="โหมดท่องจำ"
          :aria-pressed="hifzOn"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('hifz')"
        >
          <UiHifzIcon :colored="hifzOn" :size="23" />
        </button>
        <button
          v-if="playerActive"
          type="button"
          data-tour="listen"
          aria-label="ตัวเล่นเสียงอ่าน"
          :aria-expanded="playerOpen"
          class="flex h-11 items-center gap-2 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          :class="recitationStatus === 'playing' ? 'bg-night pr-3.5 pl-3 text-white' : 'w-11 justify-center text-fg'"
          @click="togglePlayer"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
          <PlayerEqualizer v-if="recitationStatus === 'playing'" playing />
        </button>
        <button
          v-else
          type="button"
          data-tour="listen"
          aria-label="ฟังหน้านี้"
          class="flex size-11 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('listen')"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" /><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
        </button>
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
            <UiSettingsIcon class="text-[17px]" />
            ตั้งค่าการอ่าน
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
