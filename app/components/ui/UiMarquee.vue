<script setup lang="ts">
const PAUSE_S = 2
const SPEED_PX_S = 30
const FADE_S = 0.3

const box = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const overflow = ref(0)

let observer: ResizeObserver | null = null
let animation: Animation | null = null
let reducedMotion = false

function stop() {
  animation?.cancel()
  animation = null
}

function start(distance: number) {
  stop()
  const el = content.value
  if (!el || distance <= 0 || reducedMotion) return
  const slide = distance / SPEED_PX_S
  const total = PAUSE_S * 2 + slide + FADE_S * 2
  const at = (s: number) => s / total
  const end = PAUSE_S + slide + PAUSE_S
  const from = 'translateX(0)'
  const to = `translateX(-${distance}px)`
  // offsets are time-based, so the pauses stay 2s whatever the slide length
  animation = el.animate(
    [
      { transform: from, opacity: 1, offset: 0 },
      { transform: from, opacity: 1, offset: at(PAUSE_S) },
      { transform: to, opacity: 1, offset: at(PAUSE_S + slide) },
      { transform: to, opacity: 1, offset: at(end) },
      { transform: to, opacity: 0, offset: at(end + FADE_S) },
      { transform: from, opacity: 0, offset: at(end + FADE_S) + 0.0001 },
      { transform: from, opacity: 1, offset: 1 },
    ],
    { duration: total * 1000, iterations: Infinity, easing: 'linear' },
  )
}

function measure() {
  const b = box.value
  const c = content.value
  if (!b || !c) return
  const next = reducedMotion ? 0 : Math.max(0, Math.ceil(c.scrollWidth - b.clientWidth))
  if (next !== overflow.value) {
    overflow.value = next
    start(next)
  }
}

onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  observer = new ResizeObserver(measure)
  if (box.value) observer.observe(box.value)
  if (content.value) observer.observe(content.value)
  measure()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  stop()
})
</script>

<template>
  <span ref="box" class="ui-marquee block min-w-0 overflow-hidden whitespace-nowrap motion-reduce:truncate" :class="{ 'is-sliding': overflow > 0 }">
    <span ref="content" class="inline-block will-change-transform motion-reduce:inline"><slot /></span>
  </span>
</template>

<style scoped>
.ui-marquee.is-sliding {
  --edge: 0.75rem;
  mask-image: linear-gradient(to right, transparent, #000 var(--edge), #000 calc(100% - var(--edge)), transparent);
}

@media (prefers-reduced-motion: reduce) {
  .ui-marquee.is-sliding {
    mask-image: none;
  }
}
</style>
