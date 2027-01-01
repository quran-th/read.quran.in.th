<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useRecitationStore } from "~/stores/recitationStore";
import { getReciterLabelTh, getReciterNameTh, getReciterStyleTh, reciterMatchesQuery } from "~/data/reciter-names-th";
import { useReciterPicks } from "~/composables/useReciterPicks";
import { useReciterPreview } from "~/composables/useReciterPreview";
import type { Reciter } from "~/types/recitation";

const emit = defineEmits<{ picked: [] }>();

const recitation = useRecitationStore();
const { reciterId, reciters, status, activeVerseKey, chapter } = storeToRefs(recitation);

const { pickCounts, pickReciter } = useReciterPicks();

const STYLE_ORDER = ["Murattal", "Mujawwad", "Muallim"];
const TOP_PICKS = 5;

interface ReciterGroup {
  name: string;
  variants: Reciter[];
  picks: number;
}

// One row per reciter; their recordings in other styles become a switch inside the row
const reciterGroups = computed<ReciterGroup[]>(() => {
  const byName = new Map<string, Reciter[]>();
  for (const r of reciters.value) {
    const name = getReciterNameTh(r);
    byName.set(name, [...(byName.get(name) ?? []), r]);
  }
  return [...byName.entries()]
    .map(([name, variants]) => ({
      name,
      variants: variants.sort((a, b) => STYLE_ORDER.indexOf(a.style) - STYLE_ORDER.indexOf(b.style)),
      picks: variants.reduce((sum, r) => sum + (pickCounts.value[r.id] ?? 0), 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "th"));
});

useKeyboardInset();

/** The keyboard's search key puts it away, so the matches get the whole sheet */
function onSearchKey(e: KeyboardEvent) {
  if (!e.isComposing && window.matchMedia("(pointer: coarse)").matches) searchRef.value?.blur();
}

const query = ref("");
const searchRef = ref<HTMLInputElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
// Matches start from the first one, wherever the full list was scrolled to
watch(query, () => listRef.value?.scrollTo({ top: 0 }), { flush: "post" });

// The reader's most-picked reciters lead the list; a search drops the split and lists matches A–Z
const sections = computed(() => {
  if (query.value.trim()) {
    const matches = reciterGroups.value.filter((g) => g.variants.some((r) => reciterMatchesQuery(r, query.value)));
    return matches.length ? [{ key: "matches", title: "", groups: matches }] : [];
  }
  const top = reciterGroups.value
    .filter((g) => g.picks > 0)
    .sort((a, b) => b.picks - a.picks)
    .slice(0, TOP_PICKS);
  const rest = reciterGroups.value.filter((g) => !top.includes(g));
  return top.length
    ? [
        { key: "top", title: "ที่คุณเลือกบ่อย", groups: top },
        { key: "all", title: "ผู้อ่านทั้งหมด", groups: rest },
      ]
    : [{ key: "all", title: "", groups: rest }];
});

// Which style each row previews and picks; starts on the one playing, else the first
const groupStyleChoice = ref<Record<string, number>>({});
function shownVariant(group: ReciterGroup): Reciter {
  const chosen = group.variants.find((r) => r.id === groupStyleChoice.value[group.name]);
  return chosen ?? group.variants.find((r) => r.id === reciterId.value) ?? group.variants[0]!;
}

function chooseGroupStyle(group: ReciterGroup, id: number) {
  groupStyleChoice.value = { ...groupStyleChoice.value, [group.name]: id };
  if (previewId.value !== null && group.variants.some((r) => r.id === previewId.value)) stopPreview();
}

const { previewId, previewLoading, togglePreview, stopPreview } = useReciterPreview(recitation.loadTimings);

// The preview plays the ayah being read, so voices are compared on the same words
function onPreviewClick(id: number) {
  if (status.value === "playing") recitation.togglePause();
  const verse = Number(activeVerseKey.value?.split(":")[1]);
  togglePreview(id, chapter.value && verse ? { chapter: chapter.value, verse } : undefined);
}

function previewTitle(id: number): string {
  if (previewId.value === id) return "หยุดตัวอย่าง";
  return activeVerseKey.value ? `ฟังอายะห์ ${activeVerseKey.value.split(":")[1]} ด้วยเสียงนี้` : "ฟังตัวอย่าง (อัล-ฟาติหะฮ์)";
}

function selectReciter(id: number) {
  stopPreview();
  pickReciter(id);
  emit("picked");
}

watch(status, (s) => {
  if (s === "playing") stopPreview();
});

onMounted(async () => {
  recitation.fetchReciters();
  await nextTick();
  const list = listRef.value;
  const current = list?.querySelector<HTMLElement>('[data-current="true"]');
  if (list && current) list.scrollTop = current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2;
  // Touch devices would pop the keyboard over the list, so only focus with a mouse
  if (window.matchMedia("(pointer: fine)").matches) searchRef.value?.focus({ preventScroll: true });
});
</script>

<template>
  <div class="flex flex-col">
    <!-- On a phone the search sits under the list: in thumb reach, and it stays put above the keyboard as the matches shrink the sheet -->
    <div class="order-last mt-2 flex items-center gap-2 rounded-[10px] bg-white/8 px-3 topbar:order-none topbar:mt-0 focus-within:outline-2 focus-within:outline-neon">
      <svg class="shrink-0 text-on-dark-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
      <input
        ref="searchRef"
        v-model="query"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        aria-label="ค้นหาผู้อ่าน"
        placeholder="ค้นหาชื่อ (ไทย / English / عربي)"
        class="h-11 min-w-0 flex-1 border-none bg-transparent text-base text-white outline-none placeholder:text-on-dark-muted sm:text-sm [&::-webkit-search-cancel-button]:hidden"
        @keydown.enter="onSearchKey"
      >
      <button
        v-if="query"
        type="button"
        aria-label="ล้างคำค้นหา"
        class="-mr-2 flex size-11 shrink-0 items-center justify-center text-on-dark-muted"
        @click="query = ''; searchRef?.focus()"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </div>

    <p v-if="!reciters.length" class="py-6 text-center text-sm text-on-dark-muted">กำลังโหลด…</p>
    <p v-else-if="sections.length === 0" class="py-6 text-center text-sm text-on-dark-muted">ไม่พบผู้อ่านชื่อนี้</p>
    <ul
      v-else
      ref="listRef"
      aria-label="เลือกผู้อ่าน"
      class="scrollbar-dot scrollbar-on-dark relative topbar:mt-2 max-h-[min(55dvh,calc(var(--visible-h,100dvh)_-_var(--list-reserve,140px)))] overflow-y-auto overscroll-contain"
    >
      <template v-for="section in sections" :key="section.key">
        <li v-if="section.title" role="presentation" class="pb-1 pt-3 text-xs font-medium text-on-dark-muted first:pt-1">
          {{ section.title }}
        </li>
        <li
          v-for="g in section.groups"
          :key="g.name"
          :data-current="g.variants.some((r) => r.id === reciterId)"
          class="relative flex items-start border-b border-white/10 pl-1"
        >
          <button
            type="button"
            class="absolute inset-0 rounded-lg transition-colors active:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon"
            :aria-pressed="g.variants.some((r) => r.id === reciterId)"
            :aria-label="`เลือก ${g.name}${shownVariant(g).style ? ' ' + getReciterStyleTh(shownVariant(g)) : ''}`"
            @click="selectReciter(shownVariant(g).id)"
          />
          <button
            type="button"
            class="relative mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors active:bg-white/20 focus-visible:outline-2 focus-visible:outline-neon"
            :class="previewId === shownVariant(g).id ? 'bg-white/15 text-neon' : 'text-on-dark-muted'"
            :aria-label="previewId === shownVariant(g).id ? 'หยุดตัวอย่าง' : `ฟังตัวอย่างเสียง ${getReciterLabelTh(shownVariant(g))}`"
            :title="previewTitle(shownVariant(g).id)"
            @click="onPreviewClick(shownVariant(g).id)"
          >
            <!-- type: the spinner's endless spin would otherwise be waited on -->
            <Transition
              type="transition"
              enter-from-class="scale-50 opacity-0"
              leave-to-class="scale-50 opacity-0"
              enter-active-class="transition-[scale,opacity] duration-200 ease-out motion-reduce:transition-none"
              leave-active-class="absolute transition-[scale,opacity] duration-150 ease-in motion-reduce:transition-none"
            >
              <svg v-if="previewId === shownVariant(g).id && previewLoading" key="loading" class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" class="opacity-25" /><path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
              <svg v-else-if="previewId === shownVariant(g).id" key="stop" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" /></svg>
              <svg v-else key="play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </Transition>
          </button>
          <div class="pointer-events-none min-w-0 flex-1">
            <div class="flex min-h-12 w-full items-center justify-between gap-3 py-2 pl-1 pr-2 text-left text-sm">
              <span class="min-w-0">
                <span class="block truncate">{{ g.name }}</span>
                <span v-if="shownVariant(g).arabicName" class="block truncate text-xs text-on-dark-muted"><bdi lang="ar">{{ shownVariant(g).arabicName }}</bdi></span>
              </span>
              <span class="flex shrink-0 items-center gap-2">
                <span v-if="shownVariant(g).hasWordTimings" class="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-on-dark-muted">ไฮไลต์ทีละคำ</span>
                <Transition
                  enter-from-class="scale-50 opacity-0"
                  leave-to-class="scale-50 opacity-0"
                  enter-active-class="transition-[scale,opacity] duration-200 ease-out motion-reduce:transition-none"
                  leave-active-class="transition-[scale,opacity] duration-150 ease-in motion-reduce:transition-none"
                >
                  <svg v-if="shownVariant(g).id === reciterId" class="shrink-0 text-neon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                </Transition>
              </span>
            </div>
            <div
              v-if="g.variants.length > 1"
              role="radiogroup"
              :aria-label="`รูปแบบการอ่านของ ${g.name}`"
              class="pointer-events-auto relative -mt-1 flex w-fit flex-wrap gap-1.5 pb-2.5 pl-1"
            >
              <button
                v-for="v in g.variants"
                :key="v.id"
                type="button"
                role="radio"
                :aria-checked="v.id === shownVariant(g).id"
                class="rounded-full px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-neon"
                :class="v.id === shownVariant(g).id ? 'bg-white text-night' : 'bg-white/8 text-on-dark-muted'"
                @click="chooseGroupStyle(g, v.id)"
              >
                {{ getReciterStyleTh(v) }}
              </button>
            </div>
          </div>
        </li>
      </template>
    </ul>
  </div>
</template>
