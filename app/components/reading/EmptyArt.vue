<script setup lang="ts">
// Small paper illustrations for the empty lists in คลังของฉัน: an open book with page tabs (bookmarks),
// a book with a clock (recently read), a Mushaf page in memorise colours (memorise)
defineProps<{ kind: 'bookmarks' | 'recent' | 'memorise' }>()
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 140 96" class="mx-auto h-24 w-36" fill="none">
    <!-- Soft ground shadow shared by all three -->
    <ellipse cx="70" cy="88" rx="46" ry="4" fill="var(--color-paper-tray)" />

    <template v-if="kind === 'bookmarks'">
      <!-- Tabs standing on the book's top edge, as on the reader -->
      <rect x="40" y="10" width="14" height="14" rx="3" fill="#f7a3c0" />
      <rect x="56" y="13" width="14" height="11" rx="3" fill="#c6a4f0" />
      <rect x="82" y="12" width="14" height="12" rx="3" fill="#8fd0a2" />
      <!-- Open book -->
      <path d="M70 22c-10-5-24-6-38-3v62c14-3 28-2 38 3z" fill="var(--color-paper-pill)" stroke="var(--color-paper-tray)" stroke-width="2" stroke-linejoin="round" />
      <path d="M70 22c10-5 24-6 38-3v62c-14-3-28-2-38 3z" fill="var(--color-paper-pill)" stroke="var(--color-paper-tray)" stroke-width="2" stroke-linejoin="round" />
      <path d="M70 22v62" stroke="var(--color-paper-tray)" stroke-width="2" />
      <path d="M40 34h22M40 42h22M40 50h18M78 34h22M78 42h22M78 50h16" stroke="var(--color-paper-tray)" stroke-width="2.5" stroke-linecap="round" />
    </template>

    <template v-else-if="kind === 'recent'">
      <!-- Book lying closed, a little turned -->
      <path d="M30 40l58-10 22 34-58 12z" fill="var(--color-paper-tray)" />
      <path d="M30 36l58-10 22 34-58 12z" fill="var(--color-paper-pill)" stroke="var(--color-paper-tray)" stroke-width="2" stroke-linejoin="round" />
      <path d="M44 42l34-6M48 49l34-6" stroke="var(--color-paper-tray)" stroke-width="2.5" stroke-linecap="round" />
      <!-- Clock -->
      <circle cx="98" cy="26" r="15" fill="#94bdf0" />
      <circle cx="98" cy="26" r="11" fill="var(--color-paper-pill)" />
      <path d="M98 19v7l5 3" stroke="#5d6aa3" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </template>

    <template v-else>
      <!-- A Mushaf page with the memorise colours, and a check for a page learned -->
      <rect x="44" y="8" width="52" height="74" rx="6" fill="var(--color-paper-pill)" stroke="var(--color-paper-tray)" stroke-width="2" />
      <rect x="50" y="18" width="40" height="14" rx="3" fill="#f6d06a" fill-opacity="0.55" />
      <rect x="50" y="36" width="40" height="14" rx="3" fill="#8fd0a2" fill-opacity="0.55" />
      <rect x="50" y="54" width="40" height="14" rx="3" fill="#94bdf0" fill-opacity="0.55" />
      <circle cx="96" cy="70" r="13" fill="var(--color-sage-600)" />
      <path d="M90 70l4 4 8-8" stroke="var(--color-paper-pill)" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" />
    </template>
  </svg>
</template>
