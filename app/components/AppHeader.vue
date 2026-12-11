<script setup lang="ts">
import { closeOverlay, feature, screen } from "~/composables/useTrack";

const { openSearch } = useSearchOverlay();
const { openLibrary } = useLibraryDrawer();
const showSettingsModal = ref(false);
// Mounted on first open so the page carries one settings modal, not one per header
const settingsMounted = ref(false);

watch(showSettingsModal, (open) => {
  if (!open) return closeOverlay();
  settingsMounted.value = true;
  feature("settings");
  screen("settings");
});

const links = [
  { to: "/", label: "อ่าน" },
  { to: "/search", label: "ค้นหา" },
  { to: "/topics", label: "หัวข้อเนื้อหา" },
  { to: "/library", label: "คลังของฉัน" },
];
</script>

<template>
  <header class="sticky top-0 z-50 w-full border-b border-line bg-canvas font-sans text-fg">
    <div class="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-6 lg:gap-6 lg:px-8">
      <NuxtLink to="/" class="flex h-11 shrink-0 items-center gap-2.5 text-[17px] font-bold tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-accent">
        <UiLogo :size="24" />
        อัลกุรอานแปลไทย
      </NuxtLink>

      <nav aria-label="เมนูหลัก" class="flex items-center gap-1 self-stretch">
        <NuxtLink v-for="link in links" :key="link.to" v-slot="{ href, navigate, isActive }" :to="link.to" custom>
          <a
            :href="href"
            :aria-haspopup="link.to === '/library' ? 'dialog' : undefined"
            :aria-current="isActive ? 'page' : undefined"
            class="relative inline-flex h-full items-center px-3.5 text-[15px] text-fg-muted transition-colors after:absolute after:inset-x-3.5 after:-bottom-px after:h-[3px] after:rounded-t-full after:bg-accent after:opacity-0 after:transition-opacity hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent lg:px-4 lg:after:inset-x-4"
            :class="[isActive && '!text-fg font-semibold after:opacity-100', { 'max-lg:hidden': link.to === '/search' }]"
            @click="link.to === '/library' ? openLibrary($event) : navigate($event)"
          >
            {{ link.label }}
          </a>
        </NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <a
          href="/search"
          aria-haspopup="dialog"
          class="flex h-11 w-[260px] items-center gap-2.5 rounded-full bg-surface-2 px-4 text-sm text-fg-muted transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent max-lg:hidden xl:w-[320px]"
          @click="openSearch"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span class="truncate">ค้นหาซูเราะห์ หรือพิมพ์ 2:255</span>
        </a>
        <UiIconButton aria-label="ค้นหา" aria-haspopup="dialog" class="lg:hidden" @click="openSearch()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </UiIconButton>
        <UiIconButton aria-label="ตั้งค่าการอ่าน" @click="showSettingsModal = true">
          <UiSettingsIcon class="text-[19px] text-fg" />
        </UiIconButton>
        <UiIconButton aria-label="คลังของฉัน" href="/library" aria-haspopup="dialog" class="max-lg:hidden" @click="openLibrary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
        </UiIconButton>
      </div>
    </div>

    <LazySettingsReaderSettingsModal v-if="settingsMounted" v-model:visible="showSettingsModal" />
  </header>
</template>
