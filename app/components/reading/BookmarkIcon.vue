<script setup lang="ts">
import type { BookmarkIcon } from '~/stores/libraryStore'

defineProps<{
  name?: BookmarkIcon
  /** Filled, for small sizes (the page tabs) where thin lines break up */
  solid?: boolean
}>()

// Line icons on a 24px grid, one per mood (labels in libraryStore's BOOKMARK_ICONS)
const PATHS: Record<BookmarkIcon, string> = {
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z',
  star: 'm12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z',
  sun: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5',
  leaf: 'M5 19.5C5 11 10 5.5 19.5 4.5 19.5 13.5 14 19 5.5 19M5 19.5l7.5-7.5',
  drop: 'M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z',
  flame: 'M12 3c.8 3.6 5.5 5.6 5.5 10.6a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.3 0 2 1 3.3 2.3 3.3 0-3.2-.4-5.8.6-8.6z',
  bulb: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z',
  // The exclamation mark is cut out of the triangle, so it still shows when filled
  warning: 'M12 3.2 2.4 19.8h19.2zM10.8 9h2.4v5.6h-2.4zM10.8 15.9h2.4v2.2h-2.4z',
}
</script>

<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    :fill="solid ? 'currentColor' : 'none'"
    :stroke="solid && name === 'warning' ? 'none' : 'currentColor'"
    :stroke-width="solid ? 1.5 : 1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    shape-rendering="geometricPrecision"
    fill-rule="evenodd"
  >
    <path :d="PATHS[name ?? 'heart'] ?? PATHS.heart" />
  </svg>
</template>
