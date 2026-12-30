<script setup lang="ts">
defineProps<{
  surahId: number;
  surahName: string;
  ayahFrom?: number;
  ayahTo?: number;
  page?: number;
  juz?: number;
  /** Whether the contents drawer (or, on a wide screen, its column) is showing */
  menuOpen?: boolean;
}>();

defineEmits<{ settings: []; menu: [] }>();

const { openSearch } = useSearchOverlay();
const { openLibrary } = useLibraryDrawer();

defineSlots<{ mode?: () => unknown }>();

const showBrand = useBrandIntro();
const router = useRouter();

// Back returns to wherever the reader came from in the app; a direct visit goes home
function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
}
</script>

<template>
  <!-- Fixed 64px from tablet up: the side panels stick below it (top-16) -->
  <header class="sticky top-0 z-30 border-b border-line bg-canvas md:h-16">
    <div class="flex items-center p-2 md:h-full md:gap-2 md:px-4 md:py-0 desk:gap-3 desk:px-6">
      <a
        href="/"
        aria-label="กลับ"
        class="-ml-2 flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent md:hidden"
        @click.prevent="goBack"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      </a>
      <button
        type="button"
        class="flex min-w-0 items-center gap-2 rounded-xl px-1 py-1 md:gap-2.5 md:px-2 text-left leading-[1.35] transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:max-w-[340px]"
        :aria-label="`สารบัญ: ${surahId} ${surahName}`"
        :aria-expanded="menuOpen"
        @click="$emit('menu')"
      >
        <UiLogo :size="26" class="size-6 shrink-0 max-[359px]:hidden md:size-[26px]" />
        <!-- Opens on the site name, then slides once to the surah; both stay laid out so the bar never shifts -->
        <span class="grid min-w-0 overflow-hidden">
          <span
            class="flex min-w-0 items-center text-[17px] font-bold transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)] [grid-area:1/1]"
            :class="showBrand ? '' : '-translate-y-full opacity-0 motion-reduce:translate-y-0'"
            aria-hidden="true"
          >
            <!-- Under 360px the star leaves with the site name, so long surah names fit -->
            <UiLogo :size="24" class="mr-2 shrink-0 min-[360px]:hidden" />
            <span class="truncate">อัลกุรอานแปลไทย</span>
          </span>
          <span
            class="flex min-w-0 flex-col items-start transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.2,1)] [grid-area:1/1]"
            :class="showBrand && 'translate-y-full opacity-0 motion-reduce:translate-y-0'"
          >
            <span class="flex max-w-full items-center gap-1 text-base font-bold">
              <span class="truncate">{{ surahId }} · {{ surahName }}</span>
              <svg class="shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </span>
            <span v-if="ayahFrom" class="max-w-full truncate text-xs text-fg-muted">
              อายะห์ {{ ayahFrom }}–{{ ayahTo }}<span v-if="page" class="max-[359px]:hidden"> · หน้า {{ page }} · ญุซ {{ juz }}</span>
            </span>
          </span>
        </span>
      </button>

      <div class="flex flex-1 justify-center">
        <a
          href="/search"
          aria-haspopup="dialog"
          class="hidden h-11 w-full max-w-[440px] items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent md:flex"
          @click="openSearch"
        >
          <svg class="shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span class="truncate">ค้นหาซูเราะห์ อายะห์ หัวข้อ หรือคำ</span>
        </a>
      </div>
      <UiIconButton aria-label="ค้นหา" aria-haspopup="dialog" class="shrink-0 text-fg md:hidden" @click="openSearch()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </UiIconButton>

      <div class="hidden shrink-0 md:block desk:w-[184px]">
        <slot name="mode" />
      </div>
      <UiIconButton aria-label="ตั้งค่าการอ่าน" class="shrink-0 text-[17px] font-bold text-fg" @click="$emit('settings')">
        <UiSettingsIcon class="text-[19px]" />
      </UiIconButton>
      <span class="hidden desk:contents">
        <UiIconButton href="/library" aria-label="คลังของฉัน" aria-haspopup="dialog" class="shrink-0 text-fg" @click="openLibrary">
          <UiLibraryIcon class="text-[19px]" />
        </UiIconButton>
      </span>
    </div>
  </header>
</template>
