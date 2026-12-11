<script setup lang="ts">
const emit = defineEmits<{ pick: [term: string] }>();

const hints = [
  { term: "2:255", label: "2:255 → อายะห์" },
  { term: "หน้า 50", label: "หน้า 50" },
  { term: "ญุซ 30", label: "ญุซ 30" },
  { term: "บะเกาะ", label: "บะเกาะ → ซูเราะห์" },
];

const { recentSearches, clearRecent } = useRecentSearches();
</script>

<template>
  <section aria-label="ไปที่ตำแหน่ง" class="flex flex-col gap-2 lg:col-span-2">
    <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">พิมพ์ตำแหน่งได้โดยตรง</h2>
    <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0 text-[13px] text-fg-2">
      <li v-for="hint in hints" :key="hint.term">
        <button
          type="button"
          class="rounded-lg bg-surface-2 px-2.5 py-[5px] transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('pick', hint.term)"
        >
          {{ hint.label }}
        </button>
      </li>
    </ul>
  </section>

  <section v-if="recentSearches.length" aria-label="ค้นหาล่าสุด" class="flex flex-col gap-1 lg:col-span-2">
    <div class="mb-1 flex items-center justify-between">
      <h2 class="text-xs font-semibold text-fg-muted">ค้นหาล่าสุด</h2>
      <button type="button" class="min-h-11 px-1 text-xs font-semibold text-fg-muted focus-visible:outline-2 focus-visible:outline-accent" @click="clearRecent">
        ล้างทั้งหมด
      </button>
    </div>
    <button
      v-for="term in recentSearches"
      :key="term"
      type="button"
      class="flex min-h-11 items-center gap-2.5 text-left text-[15px] text-fg-2 focus-visible:outline-2 focus-visible:outline-accent"
      @click="emit('pick', term)"
    >
      <svg class="shrink-0 text-fg-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
      {{ term }}
    </button>
  </section>
</template>
