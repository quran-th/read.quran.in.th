<script setup lang="ts">
type Value = string | number;

const props = withDefaults(
  defineProps<{
    options: { value: Value; label: string }[];
    modelValue: Value;
    /** Required at runtime; optional in the type so `aria-label` and `:aria-label` both type-check */
    ariaLabel?: string;
    size?: "lg" | "md" | "sm";
    /** On the dark player: neon selection, 36px options with a 44px hit area */
    dark?: boolean;
    /** "radio" for a setting's choices, "tabs" for switching views */
    kind?: "tabs" | "radio";
    /** Tabs only: ids `${idPrefix}-tab-${value}` controlling panels `${idPrefix}-panel-${value}` */
    idPrefix?: string;
  }>(),
  { ariaLabel: undefined, size: "md", dark: false, kind: "tabs", idPrefix: undefined },
);

if (import.meta.dev && !props.ariaLabel) console.warn("UiSegmented: aria-label is required");

const emit = defineEmits<{ "update:modelValue": [value: Value] }>();

// Placed by arithmetic, not measured: these controls also mount inside collapsed (display:none) rows
const selectedIndex = computed(() => props.options.findIndex((o) => o.value === props.modelValue));
const darkPillStyle = computed(() => ({
  width: `calc((100% - 8px - ${props.options.length - 1} * 4px) / ${props.options.length})`,
  translate: `calc(${selectedIndex.value} * (100% + 4px))`,
}));

const tabs = ref<HTMLButtonElement[]>([]);

function select(index: number) {
  const option = props.options[index];
  if (!option) return;
  emit("update:modelValue", option.value);
  tabs.value[index]?.focus();
}

function onKeydown(e: KeyboardEvent, index: number) {
  const last = props.options.length - 1;
  const targets: Record<string, number> = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  };
  const target = targets[e.key];
  if (target === undefined) return;
  e.preventDefault();
  select(target);
}
</script>

<template>
  <div
    :role="kind === 'radio' ? 'radiogroup' : 'tablist'"
    :aria-label="ariaLabel"
    class="grid p-1"
    :class="dark ? 'relative gap-1 rounded-[10px] bg-white/8' : 'gap-0 rounded-xl bg-surface-2 dark:bg-black/25'"
    :style="{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }"
  >
    <span
      v-if="dark && selectedIndex >= 0"
      aria-hidden="true"
      class="absolute left-1 top-1 h-9 rounded-lg bg-neon transition-[translate,width] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      :style="darkPillStyle"
    />
    <button
      v-for="(option, i) in options"
      :id="idPrefix && kind === 'tabs' ? `${idPrefix}-tab-${option.value}` : undefined"
      :key="option.value"
      :ref="(el) => { if (el) tabs[i] = el as HTMLButtonElement; }"
      type="button"
      :role="kind === 'radio' ? 'radio' : 'tab'"
      :aria-selected="kind === 'radio' ? undefined : option.value === modelValue"
      :aria-checked="kind === 'radio' ? option.value === modelValue : undefined"
      :aria-controls="idPrefix && kind === 'tabs' ? `${idPrefix}-panel-${option.value}` : undefined"
      :tabindex="option.value === modelValue ? 0 : -1"
      class="transition-colors focus-visible:outline-2"
      :class="dark
        ? [
          'relative h-9 rounded-lg text-[13px] before:absolute before:inset-x-0 before:-inset-y-1 focus-visible:outline-neon',
          option.value === modelValue ? 'font-bold text-night' : 'text-on-dark-muted',
        ]
        : [
          'relative h-11 focus-visible:outline-accent',
          size === 'sm' ? '-my-2.5' : size === 'lg' ? '-my-[3px]' : '-my-2',
        ]"
      @click="select(i)"
      @keydown="onKeydown($event, i)"
    >
      <!-- The button is the full 44px target; the painted pill keeps the 24/28/38px look inside it -->
      <span
        v-if="!dark"
        class="absolute inset-x-0 flex items-center justify-center gap-1.5 rounded-[9px] transition-colors"
        :class="[
          size === 'sm' ? 'inset-y-2.5 text-xs' : size === 'lg' ? 'inset-y-[3px] text-sm' : 'inset-y-2 text-[13px]',
          option.value === modelValue ? 'bg-raised font-semibold text-fg shadow-seg' : 'font-medium text-fg-muted',
        ]"
      ><slot name="icon" :option="option" />{{ option.label }}</span>
      <template v-else>
        {{ option.label }}
      </template>
    </button>
  </div>
</template>
