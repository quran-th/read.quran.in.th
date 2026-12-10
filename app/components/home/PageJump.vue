<script setup lang="ts">
const emit = defineEmits<{ go: [page: number] }>();
const props = defineProps<{ id: string; label: string; hint?: string; round?: "10" | "12" }>();

const value = ref("");
const touched = ref(false);

const page = computed(() => {
  const n = Number(toAsciiDigits(value.value).trim());
  return Number.isInteger(n) && n >= 1 && n <= PAGE_COUNT ? n : null;
});
const invalid = computed(() => touched.value && page.value === null);

function submit() {
  touched.value = true;
  if (page.value !== null) emit("go", page.value);
}

const radius = computed(() => (props.round === "12" ? "rounded-xl" : "rounded-[10px]"));
</script>

<template>
  <form class="flex flex-col gap-2.5" novalidate @submit.prevent="submit">
    <label :for="id" class="text-sm text-fg-muted">{{ label }}<template v-if="hint"> · {{ hint }}</template></label>
    <div class="flex gap-2">
      <input
        :id="id"
        v-model="value"
        inputmode="numeric"
        autocomplete="off"
        placeholder="เช่น 50"
        :aria-invalid="invalid"
        :aria-describedby="invalid ? `${id}-error` : undefined"
        class="h-12 min-w-0 flex-1 border bg-canvas px-3.5 text-base text-fg focus-visible:outline-2 focus-visible:outline-accent"
        :class="[radius, invalid ? 'border-fg' : 'border-line']"
      >
      <button
        type="submit"
        class="h-12 bg-fg px-[22px] font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        :class="radius"
      >
        ไป
      </button>
    </div>
    <p v-if="invalid" :id="`${id}-error`" role="alert" class="text-[13px] font-medium text-fg">
      ใส่เลขหน้าตั้งแต่ 1 ถึง {{ PAGE_COUNT }}
    </p>
  </form>
</template>
