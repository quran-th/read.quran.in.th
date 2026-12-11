<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";

const props = defineProps<{ surahs: Surah[] }>();

interface Chip { label: string; to: string; note?: string }

type Moment = "default" | "friday" | "night" | "friday-night";

// The server and the first client render always show the default list; the reader's clock is read after mount
const moment = ref<Moment>("default");

function momentAt(now: Date): Moment {
  const day = now.getDay();
  const hour = now.getHours();
  // Friday starts at Maghrib on Thursday; 18:00 stands in for it
  const friday = day === 5 || (day === 4 && hour >= 18);
  const night = hour >= 19 || hour < 4;
  if (friday && night) return "friday-night";
  if (friday) return "friday";
  return night ? "night" : "default";
}

onMounted(() => {
  moment.value = momentAt(new Date());
});

const name = (id: number) => props.surahs.find((s) => s.id === id)?.name_thai;

const chips = computed<Chip[]>(() => {
  const kahf = { label: name(18), to: "/18" };
  const fixed = [kahf, { label: name(36), to: "/36" }, { label: name(67), to: "/67" }, { label: "อายะตุลกุรสีย์", to: "/2/255" }];
  const night = [
    { label: name(67), to: "/67" },
    { label: name(32), to: "/32" },
    { label: "อายะตุลกุรสีย์", to: "/2/255" },
    { label: name(2) && `สองอายะห์ท้าย${name(2)}`, to: "/2/285" },
  ];
  const fridayKahf = { ...kahf, note: "วันศุกร์" };
  const list = {
    default: fixed,
    friday: [fridayKahf, ...fixed.slice(1)],
    night,
    "friday-night": [fridayKahf, ...night],
  }[moment.value];
  return list.filter((c): c is Chip => !!c.label);
});

const heading = computed(() => ({
  default: "อ่านบ่อย",
  friday: "อ่านวันนี้",
  night: "อ่านคืนนี้",
  "friday-night": "อ่านคืนนี้",
}[moment.value]));

const night = computed(() => moment.value === "night" || moment.value === "friday-night");
</script>

<template>
  <section aria-labelledby="home-suggest" class="px-5 pt-5 lg:px-0">
    <div class="mb-2 flex items-baseline gap-1.5 text-[13px] text-fg-muted">
      <h2 id="home-suggest" class="font-normal">{{ heading }}</h2>
      <span v-if="night" aria-hidden="true">·</span>
      <span v-if="night">ก่อนนอน</span>
    </div>
    <div class="-mr-5 flex gap-2 overflow-x-auto pr-5 [scrollbar-width:none] md:mr-0 md:flex-wrap md:overflow-visible md:pr-0 [&::-webkit-scrollbar]:hidden">
      <NuxtLink
        v-for="chip in chips"
        :key="chip.to"
        :to="chip.to"
        class="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm text-fg focus-visible:outline-2 focus-visible:outline-accent"
        :class="chip.note ? 'bg-accent-tint' : 'border border-line'"
      >
        {{ chip.label }}
        <span v-if="chip.note" class="text-xs font-medium text-accent">{{ chip.note }}</span>
      </NuxtLink>
    </div>
  </section>
</template>
