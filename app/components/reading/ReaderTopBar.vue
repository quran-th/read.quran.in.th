<script setup lang="ts">
defineProps<{
  surahId: number;
  surahName: string;
  ayahFrom?: number;
  ayahTo?: number;
  page?: number;
  juz?: number;
  /** Tablet ☰ drawer state */
  menuOpen?: boolean;
}>();

defineEmits<{ goto: []; settings: []; menu: [] }>();

const { openSearch } = useSearchOverlay();
const { openLibrary } = useLibraryDrawer();

defineSlots<{ mode?: () => unknown }>();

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
    <div class="flex items-center gap-1 p-2 md:h-full md:gap-2 md:px-4 md:py-0 desk:gap-3 desk:px-6">
      <a
        href="/"
        aria-label="กลับ"
        class="flex size-11 shrink-0 items-center justify-center rounded-full text-fg focus-visible:outline-2 focus-visible:outline-accent md:hidden"
        @click.prevent="goBack"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      </a>
      <button
        type="button"
        aria-label="เปิดสารบัญ"
        :aria-expanded="menuOpen"
        class="hidden size-11 shrink-0 items-center justify-center rounded-xl text-fg transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent md:inline-flex desk:hidden"
        @click="$emit('menu')"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <NuxtLink
        to="/"
        aria-label="หน้าแรก"
        class="-mx-1.5 hidden h-11 shrink-0 items-center gap-2.5 rounded-xl px-2.5 text-[17px] font-bold text-fg focus-visible:outline-2 focus-visible:outline-accent md:flex"
      >
        <UiLogo :size="26" />
        <span class="hidden desk:inline" aria-hidden="true">อัลกุรอานแปลไทย</span>
      </NuxtLink>
      <button
        type="button"
        class="flex min-w-0 flex-1 flex-col items-start py-1 text-left leading-[1.35] focus-visible:outline-2 focus-visible:outline-accent md:max-w-[340px] md:flex-none md:rounded-xl md:px-3 md:transition-colors md:hover:bg-surface-2"
        aria-label="เปลี่ยนซูเราะห์ หรือไปที่อายะห์"
        @click="$emit('goto')"
      >
        <span class="flex max-w-full items-center gap-1 text-base font-bold">
          <span class="truncate">{{ surahId }} · {{ surahName }}</span>
          <svg class="shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </span>
        <span v-if="ayahFrom" class="max-w-full truncate text-xs text-fg-muted">
          อายะห์ {{ ayahFrom }}–{{ ayahTo }}<template v-if="page"> · หน้า {{ page }} · ญุซ {{ juz }}</template>
        </span>
      </button>

      <div class="hidden flex-1 justify-center md:flex">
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
        class="hidden h-11 shrink-0 items-center gap-2 rounded-xl bg-surface-2 px-3.5 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent md:flex desk:hidden"
        @click="openSearch"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        ค้นหา
      </a>
      <UiIconButton aria-label="ค้นหา" aria-haspopup="dialog" class="shrink-0 text-fg md:hidden" @click="openSearch()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </UiIconButton>

      <div class="hidden w-[184px] shrink-0 md:block">
        <slot name="mode" />
      </div>
      <UiIconButton aria-label="ตั้งค่าการอ่าน" class="shrink-0 text-[17px] font-bold text-fg" @click="$emit('settings')">
        <UiSettingsIcon class="text-[19px]" />
      </UiIconButton>
      <span class="hidden desk:contents">
        <UiIconButton href="/library" aria-label="คลังของฉัน" aria-haspopup="dialog" class="shrink-0 text-fg" @click="openLibrary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
        </UiIconButton>
      </span>
    </div>
  </header>
</template>
