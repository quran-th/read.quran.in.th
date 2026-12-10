<script setup lang="ts">
const props = defineProps<{
  number: number;
  nameArabic: string;
  nameThai: string;
  meaning: string;
  revelationPlace: string;
  versesCount: number;
  pageFrom?: number;
  pageTo?: number;
}>();

const pages = computed(() => {
  if (!props.pageFrom) return "";
  return props.pageTo && props.pageTo !== props.pageFrom ? `${props.pageFrom}–${props.pageTo}` : String(props.pageFrom);
});
</script>

<template>
  <section aria-label="ข้อมูลซูเราะห์" class="overflow-hidden rounded-[20px] border border-line">
    <div class="flex flex-col items-center bg-surface px-[18px] pt-[18px] pb-4 text-center">
      <div class="flex w-full items-center gap-3" aria-hidden="true">
        <span class="h-px flex-1 bg-playing-ring" />
        <UiSurahBadge :number="number" :size="48" filled class="text-[15px]!" />
        <span class="h-px flex-1 bg-playing-ring" />
      </div>
      <MushafSurahNameLine :surah-id="number" aria-hidden="true" class="mt-1.5 text-fg [--mushaf-font-size:44px]" />
      <h1 class="text-[22px] font-bold tracking-[-0.01em] text-fg">
        <span class="sr-only" lang="ar">سورة {{ nameArabic }} </span>{{ nameThai }}
      </h1>
      <p class="text-sm text-fg-muted">{{ meaning }}</p>
    </div>
    <dl class="grid grid-cols-3 border-t border-line text-center">
      <div class="px-1 py-3">
        <dt class="text-xs text-fg-muted">ประเภท</dt>
        <dd class="text-[15px] font-semibold text-fg">{{ revelationPlace === "makkiyah" ? "มักกียะฮ์" : "มะดะนียะฮ์" }}</dd>
      </div>
      <div class="border-l border-hairline px-1 py-3">
        <dt class="text-xs text-fg-muted">จำนวน</dt>
        <dd class="text-[15px] font-semibold text-fg">{{ versesCount }} อายะห์</dd>
      </div>
      <div class="border-l border-hairline px-1 py-3">
        <dt class="text-xs text-fg-muted">หน้ามุศฮัฟ</dt>
        <dd class="text-[15px] font-semibold text-fg">{{ pages }}</dd>
      </div>
    </dl>
  </section>
</template>
