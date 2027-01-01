<script setup lang="ts">
/**
 * The bookmark's mood, colour and note, and its remove button. Shared by the Mushaf page's ribbon (`paper`)
 * and the verse reader's ayah bookmark (`app`); every pick saves at once, the note when it loses focus.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { BOOKMARK_COLORS, BOOKMARK_ICONS, BOOKMARK_NOTE_MAX, bookmarkColor, bookmarkHex, type Bookmark, type BookmarkColor, type BookmarkIcon } from '~/stores/libraryStore'

const props = defineProps<{
  bookmark?: Bookmark
  variant: 'paper' | 'app'
  /** The ayahs on the page being bookmarked; a page bookmark offers them as an optional pick */
  pageAyahs?: { surah: number; ayah: number }[]
}>()

const emit = defineEmits<{
  save: [style: { color?: BookmarkColor; icon?: BookmarkIcon; note?: string; surah?: number; ayah?: number; pinned?: true }]
  remove: []
}>()

// Removing the bookmark closes the editor; what it showed stays drawn while it fades, or the note and buttons would drop out first
const shown = shallowRef(props.bookmark)
watch(() => props.bookmark, (b) => {
  if (b) shown.value = b
})

const spansSurahs = computed(() => new Set(props.pageAyahs?.map(a => a.surah)).size > 1)

function isPicked(a: { surah: number; ayah: number }) {
  return !!shown.value?.pinned && shown.value.surah === a.surah && shown.value.ayah === a.ayah
}

/** Tapping the picked ayah again clears it, which makes the bookmark a whole-page one */
function pickAyah(a: { surah: number; ayah: number }) {
  emit('save', isPicked(a) ? { surah: undefined, ayah: undefined, pinned: undefined } : { surah: a.surah, ayah: a.ayah, pinned: true })
}

const noteField = ref<HTMLTextAreaElement | null>(null)

function saveNote() {
  if (!noteField.value || !props.bookmark) return
  const note = noteField.value.value.trim().slice(0, BOOKMARK_NOTE_MAX)
  if (note !== (props.bookmark?.note ?? '')) emit('save', { note: note || undefined })
}

// A sheet closed with Escape unmounts the textarea before it blurs, so the shell saves the note itself
defineExpose({ saveNote })
</script>

<template>
  <div v-if="variant === 'paper'">
    <template v-if="pageAyahs?.length">
      <p class="px-1 text-sm font-semibold text-ink">เลือกอายะห์</p>
      <p class="max-w-64 px-1 pb-1.5 text-[13px] leading-relaxed text-pretty text-ink-muted">เลือกอายะห์ที่ต้องการคั่นไว้ หรือไม่เลือกเพื่อคั่นทั้งหน้า</p>
      <div class="mb-2.5 flex max-w-64 gap-1 overflow-x-auto [scrollbar-width:none]">
        <button
          v-for="a in pageAyahs"
          :key="`${a.surah}:${a.ayah}`"
          type="button"
          :aria-pressed="isPicked(a)"
          :aria-label="`อายะห์ ${a.surah}:${a.ayah}`"
          class="flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full px-3 text-sm tabular-nums transition-[color,background-color,scale] duration-200 active:scale-95 motion-reduce:transition-none"
          :class="isPicked(a) ? 'font-semibold text-[rgb(40_30_20/0.85)]' : 'bg-paper-tint text-ink-muted hover:text-ink'"
          :style="isPicked(a) && shown ? { backgroundColor: bookmarkHex(bookmarkColor(shown)) } : undefined"
          @click="pickAyah(a)"
        >
          {{ spansSurahs ? `${a.surah}:${a.ayah}` : a.ayah }}
        </button>
      </div>
    </template>
    <p class="px-1 pb-1 text-[13px] text-ink-muted">เลือกสัญลักษณ์ และสีที่คั่น</p>
    <div class="grid grid-cols-4 gap-0.5">
      <button
        v-for="m in BOOKMARK_ICONS"
        :key="m.key"
        type="button"
        :aria-pressed="(shown?.icon ?? 'heart') === m.key"
        class="flex h-13 w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-xs text-ink-muted transition-colors duration-200 hover:bg-paper-tint motion-reduce:transition-none"
        :class="(shown?.icon ?? 'heart') === m.key ? 'bg-paper-tint text-ink' : ''"
        @click="emit('save', { icon: m.key, color: m.color })"
      >
        <span class="flex h-7 w-7 items-center justify-center rounded-full text-[rgb(40_30_20/0.72)] transition-[scale] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none" :class="(shown?.icon ?? 'heart') === m.key && 'scale-110'" :style="{ backgroundColor: bookmarkHex(m.color) }">
          <ReadingBookmarkIcon :name="m.key" solid class="h-3.5 w-3.5" />
        </span>
        {{ m.label }}
      </button>
    </div>
    <div class="mt-1.5 grid grid-cols-5 justify-items-center gap-0.5">
      <button
        v-for="c in BOOKMARK_COLORS"
        :key="c.key"
        type="button"
        :aria-label="`สี${c.label}`"
        :aria-pressed="(shown && bookmarkColor(shown)) === c.key"
        class="flex size-8 cursor-pointer items-center justify-center rounded-full pointer-coarse:size-11"
        @click="emit('save', { color: c.key })"
      >
        <span
          class="block h-5 w-5 rounded-full transition-[scale,box-shadow] duration-200 ease-out motion-reduce:transition-none"
          :class="(shown && bookmarkColor(shown)) === c.key ? 'scale-110 ring-2 ring-offset-2 ring-offset-paper-pill' : 'hover:scale-110'"
          :style="{ background: c.hex, '--tw-ring-color': c.hex }"
        />
      </button>
    </div>
    <textarea
      v-if="shown"
      ref="noteField"
      :value="shown.note ?? ''"
      :maxlength="BOOKMARK_NOTE_MAX"
      rows="2"
      placeholder="โน้ตสั้น ๆ ถึงตัวเอง"
      aria-label="โน้ตของที่คั่นนี้"
      class="mt-2 block w-full resize-none rounded-xl bg-paper-tint px-3 py-2 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-muted/70 focus:ring-2 focus:ring-sage-600/30"
      @change="saveNote"
    />
    <button
      v-if="shown"
      type="button"
      class="mt-1 flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium text-ink-muted transition-colors hover:bg-paper-tint hover:text-ink"
      @click="emit('remove')"
    >
      <svg aria-hidden="true" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13.6 3.7a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L9.8 21" /><path d="M22 21H7" /><path d="m5.5 11.8 6.7 6.7" /></svg>
      เอาที่คั่นออก
    </button>
  </div>

  <div v-else>
    <p class="text-[13px] font-semibold text-fg-muted">สัญลักษณ์</p>
    <div class="mt-1.5 grid grid-cols-4 gap-1">
      <button
        v-for="m in BOOKMARK_ICONS"
        :key="m.key"
        type="button"
        :aria-pressed="(shown?.icon ?? 'heart') === m.key"
        class="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[11px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-accent"
        :class="(shown?.icon ?? 'heart') === m.key ? 'bg-surface-2 font-semibold text-fg' : 'text-fg-muted hover:bg-surface'"
        @click="emit('save', { icon: m.key, color: m.color })"
      >
        <span class="flex size-8 items-center justify-center rounded-full text-night/70 transition-[scale] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none" :class="(shown?.icon ?? 'heart') === m.key && 'scale-110'" :style="{ backgroundColor: bookmarkHex(m.color) }">
          <ReadingBookmarkIcon :name="m.key" solid class="size-4" />
        </span>
        {{ m.label }}
      </button>
    </div>

    <p class="mt-5 text-[13px] font-semibold text-fg-muted">สี</p>
    <div class="mt-1 grid grid-cols-5 justify-items-center">
      <button
        v-for="c in BOOKMARK_COLORS"
        :key="c.key"
        type="button"
        :aria-label="`สี${c.label}`"
        :aria-pressed="(shown && bookmarkColor(shown)) === c.key"
        class="flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent"
        @click="emit('save', { color: c.key })"
      >
        <span
          class="block size-6 rounded-full transition-[scale,box-shadow] duration-200 ease-out motion-reduce:transition-none"
          :class="(shown && bookmarkColor(shown)) === c.key ? 'scale-110 ring-2 ring-offset-2 ring-offset-canvas' : 'hover:scale-110'"
          :style="{ background: c.hex, '--tw-ring-color': c.hex }"
        />
      </button>
    </div>

    <template v-if="shown">
      <textarea
        ref="noteField"
        :value="shown.note ?? ''"
        :maxlength="BOOKMARK_NOTE_MAX"
        rows="2"
        placeholder="โน้ตสั้น ๆ ถึงตัวเอง"
        aria-label="โน้ตของที่คั่นนี้"
        class="mt-4 block w-full resize-none rounded-[14px] border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-fg outline-none transition-colors placeholder:text-fg-subtle focus:border-accent/50 focus:bg-canvas"
        @change="saveNote"
      />
      <button
        type="button"
        class="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-danger transition-colors hover:bg-danger/8 focus-visible:outline-2 focus-visible:outline-accent"
        @click="emit('remove')"
      >
        <svg aria-hidden="true" class="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z" /><path d="M9.5 9.5h5" /></svg>
        ลบที่คั่น
      </button>
    </template>
  </div>
</template>
