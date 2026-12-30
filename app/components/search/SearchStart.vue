<script setup lang="ts">
defineProps<{ mushaf?: boolean }>();
const emit = defineEmits<{ pick: [term: string]; navigate: [] }>();

// Search only understands these patterns, so each example names what it finds rather than reading as a sentence
const hints = [
  { term: "บะเกาะ", kind: "ชื่อซูเราะห์", example: "บะเกาะ" },
  { term: "หน้า 50", kind: "หน้ามุศฮัฟ 1–604", example: "หน้า 50" },
  { term: "ญุซ 30", kind: "ญุซ 1–30", example: "ญุซ 30" },
];

const { recentSearches, clearRecent } = useRecentSearches();
</script>

<template>
  <SearchGoTo :mushaf="mushaf" @navigate="emit('navigate')" />

  <section aria-label="ค้นหาได้ด้วย" class="flex flex-col gap-2">
    <h2 class="text-xs font-semibold tracking-[0.02em] text-fg-muted">ค้นหาได้ด้วย</h2>
    <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0 text-[13px] text-fg-2">
      <li v-for="hint in hints" :key="hint.term">
        <button
          type="button"
          class="flex items-baseline gap-1.5 rounded-lg bg-surface-2 px-2.5 py-[5px] transition-colors hover:bg-line focus-visible:outline-2 focus-visible:outline-accent"
          @click="emit('pick', hint.term)"
        >
          <span class="text-fg-muted">{{ hint.kind }}</span>
          <span class="font-semibold tabular-nums text-fg">{{ hint.example }}</span>
        </button>
      </li>
    </ul>
  </section>

  <section v-if="recentSearches.length" aria-label="ค้นหาล่าสุด" class="flex flex-col gap-1">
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
