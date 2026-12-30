<script setup lang="ts">
/** One-tap reciters under the reciter card; each edge fades only while more chips are hidden past it */
import { getReciterShortNameTh, getReciterStyleTh } from "~/data/reciter-names-th";
import type { Reciter } from "~/types/recitation";

const props = defineProps<{ reciters: Reciter[] }>();
defineEmits<{ pick: [id: number] }>();

const FADE = "40px";
const row = ref<HTMLElement | null>(null);
const moreLeft = ref(false);
const moreRight = ref(false);

function measure() {
  const el = row.value;
  if (!el) return;
  moreLeft.value = el.scrollLeft > 1;
  moreRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
}

let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(measure);
  if (row.value) observer.observe(row.value);
});
onBeforeUnmount(() => observer?.disconnect());

watch(() => props.reciters, async () => {
  await nextTick();
  // A pick reorders the chips, latest first
  if (row.value) row.value.scrollLeft = 0;
  measure();
});
</script>

<template>
  <!-- The height is held while the reciters load, so the settings below don't jump -->
  <div
    ref="row"
    role="group"
    aria-label="สลับผู้อ่าน"
    class="flex min-h-11 gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,#000_var(--fade-left),#000_calc(100%_-_var(--fade-right)),transparent)]"
    :style="{ '--fade-left': moreLeft ? FADE : '0px', '--fade-right': moreRight ? FADE : '0px' }"
    @scroll.passive="measure"
  >
    <button
      v-for="r in reciters"
      :key="r.id"
      type="button"
      class="group flex h-11 shrink-0 items-center rounded-full text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neon"
      @click="$emit('pick', r.id)"
    >
      <span class="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-white/30 px-3.5 text-white transition-colors group-hover:border-white/50 group-active:bg-white/10">
        {{ getReciterShortNameTh(r) }}
        <span v-if="r.style !== 'Murattal'" class="text-xs text-on-dark-muted">{{ getReciterStyleTh(r) }}</span>
      </span>
    </button>
  </div>
</template>
