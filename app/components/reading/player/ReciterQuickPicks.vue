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
  // A pick reorders the chips, latest first. Scrolled back before the update, so the chips glide from where they now sit
  if (row.value) row.value.scrollLeft = 0;
  await nextTick();
  measure();
});

// Out of the flow a leaving chip would fall to the row's start; this keeps it where it was while it fades
function holdPlace(el: Element) {
  const chip = el as HTMLElement;
  chip.style.left = `${chip.offsetLeft}px`;
}
</script>

<template>
  <!-- The height is held while the reciters load, so the settings below don't jump -->
  <div
    ref="row"
    role="group"
    aria-label="สลับผู้อ่าน"
    class="relative flex min-h-11 gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,#000_var(--fade-left),#000_calc(100%_-_var(--fade-right)),transparent)]"
    :style="{ '--fade-left': moreLeft ? FADE : '0px', '--fade-right': moreRight ? FADE : '0px' }"
    @scroll.passive="measure"
  >
    <TransitionGroup
      enter-from-class="scale-90 opacity-0"
      leave-to-class="scale-90 opacity-0"
      enter-active-class="transition-[scale,opacity] duration-250 ease-out motion-reduce:transition-none"
      leave-active-class="pointer-events-none absolute top-0 transition-[scale,opacity] duration-150 ease-in motion-reduce:transition-none"
      move-class="transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      @before-leave="holdPlace"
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
    </TransitionGroup>
  </div>
</template>
