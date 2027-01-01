<script setup lang="ts">
import { useRecitationStore } from '~/stores/recitationStore'
import { feature } from '~/composables/useTrack'

// An installed app resumes from memory and never reloads, so it kept an old release for days.
// The page compares the build it was loaded with against the deployed one when it comes back
// to the screen (at most once a minute) and every 10 minutes while it shows.
const MIN_GAP_MS = 60_000
const EVERY_MS = 10 * 60_000

const { t } = useI18n()
const build = String(useRuntimeConfig().public.buildId ?? '')
const recitation = useRecitationStore()
const stale = ref(false)
const barRef = ref<HTMLElement | null>(null)
// A phone shows it under the header, clear of the nav and the player. Wider screens keep it on top of the
// bottom stack: above the player bar, and the other cards wait for it
const phone = usePhoneWidth()
const { base, gap } = useBottomStack()
const inStack = useBottomCard('update', () => stale.value && !phone.value, barRef)
const shown = computed(() => (phone.value ? stale.value : inStack.value))
const bottomStyle = computed(() => (!phone.value && base.value ? { bottom: `${base.value + gap}px` } : undefined))

let last = Date.now()
async function check() {
  if (stale.value || !build || document.visibilityState !== 'visible' || Date.now() - last < MIN_GAP_MS) return
  last = Date.now()
  try {
    const res = await $fetch<{ build?: unknown }>('/api/version', { cache: 'no-store' })
    if (typeof res.build !== 'string' || res.build === build) return
    stale.value = true
    // Fetch the new service worker now; pwa-update reloads by itself once nothing is playing
    navigator.serviceWorker?.getRegistration().then(reg => reg?.update()).catch(() => {})
  }
  catch {
    // offline: try again when the page next comes back
  }
}

// Once stale, a tap on an internal link loads the next page in full, unless that would cut
// off the recitation the reader is listening to
function onLinkClick(event: MouseEvent) {
  if (!stale.value || recitation.status !== 'idle') return
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null
  if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== '_self') || link.hasAttribute('download')) return
  const url = new URL(link.href)
  if (url.origin !== window.location.origin) return
  event.preventDefault()
  event.stopPropagation()
  window.location.assign(url.href)
}

function reloadNow() {
  feature('update')
  window.location.reload()
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(check, EVERY_MS)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  window.addEventListener('online', check)
  window.addEventListener('click', onLinkClick, true)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', check)
  window.removeEventListener('focus', check)
  window.removeEventListener('online', check)
  window.removeEventListener('click', onLinkClick, true)
})
</script>

<template>
  <Transition
    enter-from-class="-translate-y-3 opacity-0 md:translate-y-3"
    enter-active-class="transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity"
  >
    <!-- Inverted against the page (dark on light, light on dark) so it reads as a notice, not as part of the page -->
    <div
      v-if="shown"
      ref="barRef"
      role="status"
      class="fixed inset-x-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-fg py-2.5 pr-2.5 pl-3.5 font-sans text-canvas shadow-[0_12px_32px_rgba(0,0,0,0.28)] max-md:top-[calc(4.5rem+env(safe-area-inset-top))]"
      :class="!base && 'md:bottom-[calc(1rem+env(safe-area-inset-bottom))]'"
      :style="bottomStyle"
    >
      <UiLogo :size="28" class="shrink-0" />
      <span class="flex min-w-0 flex-1 flex-col leading-snug">
        <span class="text-sm font-semibold">{{ t('app_update.ready') }}</span>
        <span class="text-xs text-pretty text-canvas/75">{{ t('app_update.hint') }}</span>
      </span>
      <button
        type="button"
        class="min-h-11 shrink-0 rounded-xl bg-canvas px-4 text-sm font-semibold text-fg transition-opacity active:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
        @click="reloadNow"
      >
        {{ t('app_update.update') }}
      </button>
    </div>
  </Transition>
</template>
