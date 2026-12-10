<script setup lang="ts">
import type { Surah } from "~/stores/quranStore";
import { getSurahNameGlyph } from "~/composables/useSurahNameGlyph";

defineProps<{ surah: Surah; current?: boolean; dense?: boolean; to?: string }>();
defineEmits<{ navigate: [path: string] }>();

// Shared by every row: false when the glyph font can't load, so rows show the plain Arabic name instead
const glyphFontOk = useState("surah-glyph-font-ok", () => true);
const glyphFontChecked = useState("surah-glyph-font-checked", () => false);

onMounted(() => {
  if (glyphFontChecked.value || !document.fonts) return;
  glyphFontChecked.value = true;
  document.fonts.load("22px SurahNameV4", getSurahNameGlyph(1)).then(
    (faces) => { if (!faces.length) glyphFontOk.value = false; },
    () => { glyphFontOk.value = false; },
  );
});
</script>

<template>
  <li class="border-b border-hairline">
    <NuxtLink
      :to="to ?? `/${surah.id}`"
      class="flex items-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      :class="dense ? 'min-h-[62px] gap-3 py-1.5' : 'min-h-[68px] gap-3.5 py-2'"
      @click="$emit('navigate', to ?? `/${surah.id}`)"
    >
      <UiSurahBadge :number="surah.id" />
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="text-base font-semibold text-fg">{{ surah.name_thai }}</span>
        <span class="text-[13px] text-fg-muted">{{ surah.name_meaning_thai }} · {{ surah.verses_count }} อายะห์</span>
      </span>
      <span v-if="current" class="text-xs font-semibold text-accent">กำลังอ่าน</span>
      <span v-if="glyphFontOk" class="sr-only" lang="ar">{{ surah.name_arabic }}</span>
      <span v-if="glyphFontOk" aria-hidden="true" dir="rtl" class="shrink-0 font-[SurahNameV4] text-[22px] leading-none text-fg">{{ getSurahNameGlyph(surah.id) }}</span>
      <span v-else dir="rtl" lang="ar" class="font-arabic text-xl leading-[1.6] text-fg">{{ surah.name_arabic }}</span>
    </NuxtLink>
  </li>
</template>
