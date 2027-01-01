import { onBeforeUnmount, onMounted, ref } from 'vue'

const SPREAD_QUERY = '(orientation: landscape) and (min-width: 1024px)'
const PANE_QUERY = '(min-width: 768px)'
// Must match the short-landscape media rules in assets/css/mushaf-scales.css, MushafPageView.vue and MushafReader.vue.
// Phones on their side are 320–440px tall, the shortest iPad landscape 744px; 1024px and up is the spread's
const SHORT_LANDSCAPE_QUERY = '(orientation: landscape) and (height <= 500px) and (width < 1024px)'

function useMediaQuery(query: string) {
  // Client-side navigation can read the viewport now; SSR and hydration must start false
  const canReadNow = import.meta.client && !useNuxtApp().isHydrating
  const matches = ref(canReadNow ? window.matchMedia(query).matches : false)
  let mql: MediaQueryList | null = null

  function handleChange(e: MediaQueryListEvent) {
    matches.value = e.matches
  }

  onMounted(() => {
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener('change', handleChange)
  })

  onBeforeUnmount(() => {
    mql?.removeEventListener('change', handleChange)
  })

  return matches
}

/** True when the viewport is wide enough for the two-page Mushaf spread. False during SSR. */
export function useSpreadMode() {
  return useMediaQuery(SPREAD_QUERY)
}

/** True from tablet width up, where a single page has room for a translation pane beside it. False during SSR. */
export function usePaneMode() {
  return useMediaQuery(PANE_QUERY)
}

/** A phone on its side: too short to fit a page to the height, so the page fills the width and scrolls. False during SSR. */
export function useShortLandscape() {
  return useMediaQuery(SHORT_LANDSCAPE_QUERY)
}

/** True from Tailwind's lg breakpoint up, where a dialog has room for a side panel. False during SSR. */
export function useDesktopLayout() {
  return useMediaQuery('(min-width: 64rem)')
}

/** Phone widths, where the bottom nav and the player own the bottom of the screen */
export function usePhoneWidth() {
  return useMediaQuery('(width < 48rem)')
}
