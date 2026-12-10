<script setup lang="ts">
import { feature, screen, closeOverlay } from "~/composables/useTrack";

definePageMeta({ bottomNav: true });

const surahs = await useSurahs();

const tab = ref<string | number>("surah");
const tabs = [
  { value: "surah", label: "ซูเราะห์" },
  { value: "juz", label: "ญุซ" },
  { value: "page", label: "หน้า" },
  { value: "topic", label: "หัวข้อเนื้อหา" },
];

const frequent = computed(() => {
  const named = (id: number) => surahs.value.find((s) => s.id === id)?.name_thai;
  const list = [
    { label: named(18), to: "/18" },
    { label: named(36), to: "/36" },
    { label: named(67), to: "/67" },
    { label: "อายะตุลกุรสีย์", to: "/2/255" },
  ];
  return list.filter((c): c is { label: string; to: string } => !!c.label);
});

const juzRows = computed(() =>
  JUZ_STARTS.map((start, i) => {
    const surah = surahs.value.find((s) => s.id === start.surah);
    return {
      number: i + 1,
      to: juzPath(i + 1),
      start: `${surah?.name_thai ?? ""} ${start.surah}:${start.ayah}`.trim(),
    };
  }),
);

const fatihahPlay = "/1?play";

const showSettings = ref(false);
// Mounted on first open: AppHeader holds the desktop modal, this page the mobile one
const settingsMounted = ref(false);
watch(showSettings, (open) => {
  if (!open) return closeOverlay();
  settingsMounted.value = true;
  feature("settings");
  screen("settings");
});

useSeoMeta({
  title: "อัลกุรอาน - อัลกุรอานพร้อมคำแปลภาษาไทย",
  ogTitle: "อัลกุรอานแปลไทย",
  description: "ศึกษาความหมายอัลกุรอานภาษาไทย ด้วยแหล่งคำแปลที่หลากหลาย",
  ogDescription: "ศึกษาความหมายอัลกุรอานภาษาไทย ด้วยแหล่งคำแปลที่หลากหลาย",
});
</script>

<template>
  <div class="mx-auto flex flex-col bg-canvas pb-6 text-fg md:max-w-[760px] lg:grid lg:max-w-[1200px] lg:grid-cols-[minmax(300px,360px)_1fr] lg:items-start lg:gap-10 lg:px-8 lg:pt-8 lg:pb-12">
    <header class="flex items-center gap-1 pb-1.5 pl-5 pr-3 pt-3.5 md:hidden">
      <NuxtLink to="/" class="flex h-11 flex-1 items-center gap-2 text-[17px] font-bold tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-accent">
        <UiLogo :size="22" />
        อัลกุรอานแปลไทย
      </NuxtLink>
      <UiIconButton aria-label="ค้นหา" to="/search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </UiIconButton>
      <UiIconButton aria-label="ตั้งค่าการอ่าน" @click="showSettings = true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></svg>
      </UiIconButton>
      <UiIconButton aria-label="คลังของฉัน" to="/library">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></svg>
      </UiIconButton>
    </header>


    <h1 class="sr-only">อัลกุรอานแปลไทย</h1>

    <aside class="flex flex-col lg:sticky lg:top-24 lg:self-start">
      <HomeContinueCard />

      <section aria-label="อ่านบ่อย" class="px-5 pt-5 lg:px-0">
        <div class="mb-2 text-[13px] text-fg-muted">อ่านบ่อย</div>
        <div class="-mr-5 flex gap-2 overflow-x-auto pr-5 [scrollbar-width:none] md:mr-0 md:flex-wrap md:overflow-visible md:pr-0 [&::-webkit-scrollbar]:hidden">
          <NuxtLink
            v-for="chip in frequent"
            :key="chip.to"
            :to="chip.to"
            class="flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-line px-3.5 text-sm text-fg focus-visible:outline-2 focus-visible:outline-accent"
          >
            {{ chip.label }}
          </NuxtLink>
        </div>
      </section>
      <NuxtLink :to="fatihahPlay" class="mt-5 hidden flex-col gap-0.5 rounded-2xl bg-surface px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-accent lg:flex">
        <span class="text-[15px] font-semibold text-fg">ฟังเสียงอ่าน</span>
        <span class="text-[13px] leading-relaxed text-fg-muted">เริ่มฟังอัล-ฟาติฮะฮ์ ทีละอายะห์ พร้อมคำอธิบายภาษาไทย</span>
      </NuxtLink>
      <div class="hidden lg:block">
        <HomeRecentList />
      </div>
      <NuxtLink to="/library" class="mt-4 hidden min-h-11 items-center text-sm font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent lg:inline-flex">คลังของฉัน →</NuxtLink>
    </aside>

    <div class="flex min-w-0 flex-col">
      <div class="px-5 pb-1 pt-6 lg:px-0 lg:pt-0 lg:pb-2 md:max-w-md">
        <UiSegmented v-model="tab" :options="tabs" aria-label="เรียกดู" size="lg" id-prefix="home" />
      </div>

      <ul v-if="tab === 'surah'" :id="`home-panel-${tab}`" role="tabpanel" :aria-labelledby="`home-tab-${tab}`" class="m-0 list-none px-5 md:grid md:grid-cols-2 md:gap-x-8 lg:gap-x-10 lg:px-0">
        <BrowseSurahRow v-for="s in surahs" :key="s.id" :surah="s" />
      </ul>

      <ul v-else-if="tab === 'juz'" :id="`home-panel-${tab}`" role="tabpanel" :aria-labelledby="`home-tab-${tab}`" class="m-0 list-none px-5 md:grid md:grid-cols-2 md:gap-x-8 lg:gap-x-10 lg:px-0">
        <li v-for="j in juzRows" :key="j.number" class="border-b border-hairline">
          <NuxtLink :to="j.to" class="flex min-h-[68px] items-center gap-3.5 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <UiSurahBadge :number="j.number" />
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="text-base font-semibold">ญุซ {{ j.number }}</span>
              <span class="text-[13px] text-fg-muted">เริ่มที่ {{ j.start }}</span>
            </span>
          </NuxtLink>
        </li>
      </ul>

      <div v-else-if="tab === 'page'" :id="`home-panel-${tab}`" role="tabpanel" :aria-labelledby="`home-tab-${tab}`" class="px-5 py-6 lg:max-w-md lg:px-0">
        <HomePageJump id="home-page" :label="`ไปที่หน้ามุศฮัฟ (1–${PAGE_COUNT})`" @go="navigateTo(`/page/${$event}`)" />
        <p class="mt-3 hidden text-[13px] text-fg-muted md:block">อัลกุรอานมี {{ PAGE_COUNT }} หน้าตามมุศฮัฟมาตรฐาน พิมพ์เลขหน้าเพื่อไปยังหน้านั้นโดยตรง</p>
      </div>

      <div v-else :id="`home-panel-${tab}`" role="tabpanel" :aria-labelledby="`home-tab-${tab}`" class="flex flex-col items-start gap-3 px-5 py-8 lg:px-0">
        <p class="text-base font-semibold">หัวข้อเนื้อหา เร็ว ๆ นี้</p>
        <p class="text-sm text-fg-muted">เรากำลังจัดหัวข้อและช่วงอายะห์ให้ตรวจทานได้ก่อนเผยแพร่</p>
        <UiPillButton to="/topics">ดูหน้าหัวข้อเนื้อหา</UiPillButton>
      </div>

    </div>

    <footer class="px-5 pt-8 pb-2 text-center lg:col-span-2 lg:px-0 lg:text-left">
      <NuxtLink to="/about" class="inline-flex min-h-11 items-center text-[13px] text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent">เกี่ยวกับ read.quran.in.th</NuxtLink>
    </footer>

    <LazySettingsReaderSettingsModal v-if="settingsMounted" v-model:visible="showSettings" />
  </div>
</template>
