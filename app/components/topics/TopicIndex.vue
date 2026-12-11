<script setup lang="ts">
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";
import { useQuranStore } from "~/stores/quranStore";

const { index, status, load } = useTopicIndex();
const quranStore = useQuranStore();
const inputId = useId();
const query = ref("");

// /topics loads during SSR; home opens this lazily, and a failed ISR render retries here
onMounted(() => {
  if (!index.value) retry();
});

function retry() {
  if (status.value === "error") status.value = "idle";
  load();
}

const surahNames = computed(() => new Map(quranStore.surahs.map((s) => [s.id, s.name_thai])));

const groups = computed(() => {
  const all = index.value?.groups ?? [];
  const q = query.value.trim().toLowerCase();
  if (!q) return all;
  return all
    .map((g) => ({ ...g, topics: g.topics.filter((t) => t.th.includes(q) || t.en.toLowerCase().includes(q)) }))
    .filter((g) => g.topics.length);
});

const matchCount = computed(() => groups.value.reduce((n, g) => n + g.topics.length, 0));

function range(t: { from: number; to: number }) {
  return t.from === t.to ? `อายะห์ ${t.from}` : `อายะห์ ${t.from}–${t.to}`;
}
</script>

<template>
  <div class="@container flex flex-col">
    <div v-if="index" class="flex flex-col gap-3">
      <p class="text-xs leading-relaxed text-fg-muted">หากพบข้อผิดพลาดในเนื้อหา กดรายงาน หรือติดต่อเพจ <a href="https://www.facebook.com/quran.in.th" target="_blank" rel="noopener" class="font-medium text-accent underline-offset-2 hover:underline">quran.in.th</a></p>
      <div class="flex h-12 items-center gap-2 rounded-[14px] bg-surface px-3 @5xl:max-w-xl">
        <label :for="inputId" class="sr-only">ค้นหาหัวข้อ</label>
        <svg class="shrink-0 text-fg-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          :id="inputId"
          v-model="query"
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          placeholder="ค้นหาจากคีย์เวิร์ด เช่น ความอดทน"
          class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted [&::-webkit-search-cancel-button]:hidden"
        >
        <button
          v-if="query"
          type="button"
          aria-label="ล้างคำค้น"
          class="-mr-1.5 flex size-11 items-center justify-center rounded-full text-fg-muted focus-visible:outline-2 focus-visible:outline-accent"
          @click="query = ''"
        >
          <span class="flex size-8 items-center justify-center rounded-full bg-surface-2">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </span>
        </button>
      </div>
      <p class="sr-only" aria-live="polite">{{ query.trim() ? `พบ ${matchCount} หัวข้อ` : "" }}</p>

      <p v-if="!groups.length" class="px-1 py-8 text-center text-sm text-fg-muted">
        ไม่พบหัวข้อที่ตรงกับ “{{ query.trim() }}”
      </p>

      <section v-for="g in groups" :key="g.surah" :aria-labelledby="`topic-surah-${g.surah}`" class="pt-3">
        <h2 :id="`topic-surah-${g.surah}`" class="flex min-h-11 items-center gap-3 px-1">
          <UiSurahBadge :number="g.surah" :size="36" />
          <span class="flex-1 text-base font-semibold text-fg">{{ surahNames.get(g.surah) ?? `ซูเราะห์ที่ ${g.surah}` }}</span>
          <span aria-hidden="true" dir="rtl" class="shrink-0 font-[SurahNameV4] text-[22px] leading-none text-fg-muted">{{ getSurahNameGlyph(g.surah) }}</span>
        </h2>
        <!-- Columns fill top to bottom, so a surah's topics read in ayah order down each column -->
        <ul class="m-0 mt-1 list-none gap-x-4 @2xl:columns-2 @5xl:columns-3">
          <li v-for="t in g.topics" :key="t.from" class="break-inside-avoid">
            <NuxtLink
              :to="`/${g.surah}/${t.from}`"
              class="flex min-h-12 items-baseline gap-3 rounded-xl px-3 py-2.5 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              <span class="min-w-0 flex-1 text-[15px] leading-snug text-fg"><ThaiText :text="t.th" /></span>
              <span class="shrink-0 text-xs tabular-nums text-fg-muted">{{ range(t) }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </div>

    <div v-else-if="status === 'error'" class="flex flex-col items-start gap-3 py-8">
      <p class="text-base font-semibold">โหลดหัวข้อเนื้อหาไม่สำเร็จ</p>
      <p class="text-sm text-fg-muted">ตรวจสอบการเชื่อมต่อ แล้วลองอีกครั้ง</p>
      <UiPillButton @click="retry">ลองอีกครั้ง</UiPillButton>
    </div>

    <div v-else class="flex flex-col gap-3" aria-busy="true">
      <span class="sr-only">กำลังโหลดหัวข้อเนื้อหา</span>
      <div class="h-16 animate-pulse rounded-xl bg-surface motion-reduce:animate-none" />
      <div class="h-12 animate-pulse rounded-[14px] bg-surface motion-reduce:animate-none" />
      <div v-for="n in 2" :key="n" class="flex flex-col gap-2 pt-3">
        <div class="flex items-center gap-3 px-1">
          <span class="size-9 animate-pulse rounded-lg bg-surface-2 motion-reduce:animate-none" />
          <span class="h-4 w-28 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
        </div>
        <span v-for="w in ['86%', '72%', '80%']" :key="w" class="mx-3 my-2 h-3.5 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" :style="{ width: w }" />
      </div>
    </div>
  </div>
</template>
