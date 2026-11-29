<script setup lang="ts">
import type { QuranVerseEntry } from '~/types/quran'
import WheelPicker from '~/components/reading/WheelPicker.vue'
import { useReaderSettingsStore } from '~/stores/readerSettingsStore'
import { DEFAULT_RECITER_ID, useRecitationStore } from '~/stores/recitationStore'
import {
  type ShareCardAyah,
  type ShareCardBackground,
  type ShareCardFormat,
  backgroundFromColor,
  loadQcfPages,
  loadShareCardFonts,
  luminance,
  renderShareCard,
  shareCardReference,
} from '~/utils/shareCard'

const props = defineProps<{
  visible: boolean
  surahNumber: number
  surahName?: string
  ayah: number
  sourceId?: number
}>()

const emit = defineEmits<{ 'update:visible': [value: boolean] }>()

const { t } = useI18n()
const { public: { assetsBaseUrl } } = useRuntimeConfig()
const readerSettings = useReaderSettingsStore()
const recitation = useRecitationStore()

/** More ayahs than this shrink the text past easy reading on a phone */
const MAX_AYAHS = 10

interface Preset {
  id: string
  background: ShareCardBackground
  text: string
}

// Ordered light to dark, each tuned to a mood common in the Qur'an
const presets: Preset[] = [
  { id: 'nur', background: { base: '#f7f0dc', blobs: ['#fffaf0', '#f1dca6', '#fbefd0', '#e8d3a0'] }, text: '#3a2f1c' },
  { id: 'dawn', background: { base: '#3d5f73', blobs: ['#e9a77f', '#3f8a8c', '#c7627a', '#f0c27b'], scrim: 0.12 }, text: '#ffffff' },
  { id: 'blossom', background: { base: '#f6dcd6', blobs: ['#f3b7c3', '#fde3c3', '#cfe1ea', '#f0c9d8'] }, text: '#3b2a33' },
  { id: 'forgiveness', background: { base: '#d9d1ea', blobs: ['#efe8f6', '#b9acd8', '#f2dfe6', '#c7d3ea'] }, text: '#2f2840' },
  { id: 'paper', background: { base: '#f6f1e6', blobs: ['#ead9bd', '#dfe6d3', '#f3dccd', '#e6ddc9'] }, text: '#2b2925' },
  { id: 'mist', background: { base: '#c9ced3', blobs: ['#e6e9ec', '#aab4bd', '#dde2e0', '#b8c2c8'] }, text: '#2a3038' },
  { id: 'desert', background: { base: '#d1a473', blobs: ['#ecd0a6', '#b8794e', '#f3e0bf', '#a8643f'] }, text: '#2e1f14' },
  { id: 'sage', background: { base: '#4d6b58', blobs: ['#9db59a', '#2f4437', '#c9b98f', '#6f8f7a'], scrim: 0.06 }, text: '#fbf8f1' },
  { id: 'garden', background: { base: '#1f4d3a', blobs: ['#4f9a6b', '#a7c97f', '#173a2c', '#2f7a6a'], scrim: 0.08 }, text: '#f6f3e4' },
  { id: 'rain', background: { base: '#2f5d66', blobs: ['#7fb7b0', '#3e7f7a', '#a9c8c0', '#25474f'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'lagoon', background: { base: '#16424d', blobs: ['#2a9d8f', '#9cc5a1', '#1d3557', '#e9c46a'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'sea', background: { base: '#0b2a3f', blobs: ['#145a7a', '#0f3d5c', '#2f8aa0', '#06192a'] }, text: '#e9f4f7' },
  { id: 'dusk', background: { base: '#2b2150', blobs: ['#7b4f9e', '#e07a5f', '#3d5a80', '#f2a65a'], scrim: 0.1 }, text: '#ffffff' },
  { id: 'hereafter', background: { base: '#2b2f3a', blobs: ['#8a8f9c', '#3c4252', '#c9b48a', '#1c1f28'], scrim: 0.1 }, text: '#f3efe6' },
  { id: 'lonely', background: { base: '#3a4250', blobs: ['#5b6676', '#2a313d', '#6f7b8a', '#232933'], scrim: 0.06 }, text: '#e6eaef' },
  { id: 'majesty', background: { base: '#141633', blobs: ['#2a2f6b', '#6b5a2e', '#1d2350', '#3b2f5e'] }, text: '#f2dfa6' },
  { id: 'night', background: { base: '#0e1524', blobs: ['#1f3358', '#174a5e', '#4b3466', '#0f2238'] }, text: '#f3e7c6' },
  { id: 'ember', background: { base: '#2a1512', blobs: ['#7a2e1f', '#3d1a14', '#a8552c', '#1c0d0b'] }, text: '#f6e6d8' },
  { id: 'hellfire', background: { base: '#120504', blobs: ['#2a0a06', '#4a0f0a', '#c2410c', '#7f1d1d'] }, text: '#fde8d4' },
  { id: 'despair', background: { base: '#0b0c0f', blobs: ['#1a1d24', '#121418', '#22262e', '#08090b'] }, text: '#c9ccd3' },
]

const textSwatches = ['#ffffff', '#fbf3dc', '#f0d28c', '#2b2925', '#3f5848', '#4a2f3d']

type Tool = 'ayahs' | 'source' | 'show' | 'format' | 'size' | 'background' | 'text'
const tools: { id: Tool; icon?: string[] }[] = [
  { id: 'ayahs', icon: ['M4 6h16', 'M4 12h16', 'M4 18h10'] },
  { id: 'source', icon: ['m5 8 6 6', 'm4 14 6-6 2-3', 'M2 5h12', 'M7 2h1', 'm22 22-5-10-5 10', 'M14 18h6'] },
  { id: 'show', icon: ['M4 7V4h16v3', 'M9 20h6', 'M12 4v16'] },
  { id: 'format', icon: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'] },
  { id: 'size', icon: ['M3 18 7.5 6 12 18', 'M4.6 14h5.8', 'M14 18l3.5-9 3.5 9', 'M15.2 15h4.6'] },
  { id: 'background' },
  { id: 'text' },
]
const activeTool = ref<Tool | null>(null)
const chromeHidden = ref(false)

// iOS-style glass: translucent fill, heavy blur with boosted saturation, a bright top rim
const glassButton = 'bg-white/18 text-white backdrop-blur-xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.55),inset_0_0_0_1px_rgba(255,255,255,0.22),0_8px_24px_-8px_rgba(0,0,0,0.4)] hover:bg-white/28'
const glassButtonActive = 'bg-white/85 text-ink backdrop-blur-xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(255,255,255,0.6),0_8px_24px_-8px_rgba(0,0,0,0.45)]'
const glassPanel = 'bg-white/62 text-ink backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(255,255,255,0.5),0_16px_40px_-12px_rgba(0,0,0,0.5)]'
function onPreviewTap() {
  if (activeTool.value) activeTool.value = null
  else chromeHidden.value = true
}
function pickTool(id: Tool) {
  activeTool.value = activeTool.value === id ? null : id
}

function meshCss(bg: ShareCardBackground) {
  const [a, b, c, d] = bg.blobs
  return `radial-gradient(circle at 15% 15%, ${a}, transparent 60%), radial-gradient(circle at 95% 45%, ${b}, transparent 60%), radial-gradient(circle at 20% 85%, ${c}, transparent 60%), radial-gradient(circle at 85% 100%, ${d ?? c}, transparent 60%), ${bg.base}`
}

const formats: { id: ShareCardFormat; ratio: string }[] = [
  { id: 'story', ratio: '9:16' },
  { id: 'post', ratio: '4:5' },
  { id: 'square', ratio: '1:1' },
]

const textScales = [
  { id: 's', value: 0.86 },
  { id: 'm', value: 1 },
  { id: 'l', value: 1.16 },
]

const sheet = ref<HTMLDialogElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

const fromAyah = ref(props.ayah)
const toAyah = ref(props.ayah)
const sourceId = ref<number | undefined>(props.sourceId ?? readerSettings.selectedSourceId)
const format = ref<ShareCardFormat>('story')
const presetId = ref<string>('dawn')
const customBg = ref('#2f3e46')
/** null follows the background's own text colour */
const customText = ref<string | null>(null)
const showArabic = ref(true)
const showTranslation = ref(true)
const textScale = ref(1)

const versesCount = ref<number>(0)
const ayahs = ref<ShareCardAyah[]>([])
const loading = ref(false)
const loadError = ref(false)
const overflow = ref(false)
const imageBlob = ref<File | null>(null)
const linkCopied = ref(false)

const background = computed<ShareCardBackground>(() =>
  presetId.value === 'custom'
    ? backgroundFromColor(customBg.value)
    : presets.find((p) => p.id === presetId.value)!.background,
)
const autoText = computed(() => {
  if (presetId.value !== 'custom') return presets.find((p) => p.id === presetId.value)!.text
  return luminance(customBg.value) > 0.4 ? '#2b2925' : '#ffffff'
})
const textColor = computed(() => customText.value ?? autoText.value)

const sourceName = computed(() => readerSettings.translationSources.find((s) => s.id === sourceId.value)?.name)
const ayahOptions = computed(() => Array.from({ length: versesCount.value }, (_, i) => i + 1))
const ayahWheels = [{ id: 'from' }, { id: 'to' }] as const
const fromWheel = computed(() => ayahOptions.value.map((n) => ({ value: n, label: String(n) })))
const toWheel = computed(() =>
  ayahOptions.value.filter((n) => n >= fromAyah.value && n < fromAyah.value + MAX_AYAHS).map((n) => ({ value: n, label: String(n) })),
)

watch(fromAyah, (from) => {
  if (toAyah.value < from) toAyah.value = from
  if (toAyah.value >= from + MAX_AYAHS) toAyah.value = from + MAX_AYAHS - 1
})

function toggleArabic() {
  if (showArabic.value && !showTranslation.value) return
  showArabic.value = !showArabic.value
}
function toggleTranslation() {
  if (showTranslation.value && !showArabic.value) return
  showTranslation.value = !showTranslation.value
}

// Word glyphs per surah: the same static file the reader loads, cached across opens
const wordFiles = new Map<number, Promise<QuranVerseEntry[]>>()
function surahWords(surah: number) {
  let pending = wordFiles.get(surah)
  if (!pending) {
    pending = fetch(`${assetsBaseUrl}/quran-words/${surah}.json`).then((r) => (r.ok ? r.json() : []))
    pending.catch(() => wordFiles.delete(surah))
    wordFiles.set(surah, pending)
  }
  return pending
}

interface ApiVerse { verseNumber: number; content: string; translation: string }
interface ApiSurah { verses_count: number; sourceId: number; verses: ApiVerse[] }

let loadToken = 0
async function loadAyahs() {
  const token = ++loadToken
  loading.value = true
  loadError.value = false
  try {
    const params = new URLSearchParams({
      offset: String(fromAyah.value - 1),
      limit: String(toAyah.value - fromAyah.value + 1),
    })
    if (sourceId.value !== undefined) params.set('sourceId', String(sourceId.value))
    // Fetched here rather than through quranStore, which would swap out the verses being read
    const [res, words] = await Promise.all([
      $fetch<{ success: boolean; data: ApiSurah }>(`/api/surahs/${props.surahNumber}?${params}`),
      surahWords(props.surahNumber).catch(() => [] as QuranVerseEntry[]),
      loadShareCardFonts(),
    ])
    if (token !== loadToken) return
    if (!res.success) throw new Error('surah fetch failed')
    versesCount.value = res.data.verses_count
    if (sourceId.value === undefined) sourceId.value = res.data.sourceId
    const byNumber = new Map(words.map((v) => [v.verse_number, v.words]))
    const next = res.data.verses.map<ShareCardAyah>((v) => ({
      verseNumber: v.verseNumber,
      translation: v.translation ?? '',
      arabicText: v.content,
      glyphs: (byNumber.get(v.verseNumber) ?? []).map((w) => ({
        code: w.code_v2,
        page: w.page_number,
        isEnd: w.char_type_name === 'end',
      })),
    }))
    await loadQcfPages([...new Set(next.flatMap((a) => a.glyphs.map((g) => g.page)))], assetsBaseUrl)
    if (token !== loadToken) return
    ayahs.value = next
  }
  catch (e) {
    if (token === loadToken) loadError.value = true
    console.error('Share image: failed to load ayahs', e)
  }
  finally {
    if (token === loadToken) loading.value = false
  }
}

let blobTimer: ReturnType<typeof setTimeout> | undefined
function draw() {
  if (!canvas.value || !ayahs.value.length) return
  const result = renderShareCard(
    canvas.value,
    { surahName: props.surahName ?? '', surahNumber: props.surahNumber, ayahs: ayahs.value, sourceName: sourceName.value },
    {
      format: format.value,
      background: background.value,
      textColor: textColor.value,
      showArabic: showArabic.value,
      showTranslation: showTranslation.value,
      textScale: textScale.value,
    },
  )
  overflow.value = result.overflow
  // Built ahead of the tap: iOS drops the share gesture if the click handler awaits toBlob
  imageBlob.value = null
  clearTimeout(blobTimer)
  blobTimer = setTimeout(() => {
    const target = canvas.value
    target?.toBlob((blob) => {
      if (blob && target === canvas.value) imageBlob.value = new File([blob], fileName(), { type: 'image/png' })
    }, 'image/png')
  }, 200)
}

function fileName() {
  const range = fromAyah.value === toAyah.value ? `${fromAyah.value}` : `${fromAyah.value}-${toAyah.value}`
  return `quran-${props.surahNumber}-${range}.png`
}

watch([fromAyah, toAyah, sourceId], () => {
  if (props.visible) loadAyahs()
})
watch([ayahs, format, background, textColor, showArabic, showTranslation, textScale, sourceName], () => draw(), { flush: 'post' })

watch(() => props.visible, async (open) => {
  const root = document.documentElement
  if (!open) {
    if (sheet.value?.open) sheet.value.close()
    root.style.overflow = ''
    return
  }
  fromAyah.value = props.ayah
  toAyah.value = props.ayah
  chromeHidden.value = false
  sourceId.value = props.sourceId ?? readerSettings.selectedSourceId
  await nextTick()
  if (sheet.value && !sheet.value.open) sheet.value.showModal()
  sheet.value?.querySelector<HTMLElement>('#share-sheet-title')?.focus()
  root.style.overflow = 'hidden'
  readerSettings.fetchTranslationSources()
  await loadAyahs()
  draw()
}, { immediate: true })

onBeforeUnmount(() => {
  clearTimeout(blobTimer)
  document.documentElement.style.overflow = ''
})

function close() {
  emit('update:visible', false)
}

const canShareFiles = computed(() => {
  if (!import.meta.client || !imageBlob.value || !navigator.canShare) return false
  return navigator.canShare({ files: [imageBlob.value] })
})

function shareUrl() {
  const params = new URLSearchParams()
  const source = readerSettings.translationSources.find((s) => s.id === sourceId.value)
  if (sourceId.value && !source?.is_default) params.set('translation', String(sourceId.value))
  if (recitation.reciterId !== DEFAULT_RECITER_ID) params.set('reciter', String(recitation.reciterId))
  const query = params.toString()
  return `${window.location.origin}/${props.surahNumber}/${fromAyah.value}${query ? `?${query}` : ''}`
}

function shareTitle() {
  return `${props.surahName ?? ''} (${shareCardReference({ surahName: '', surahNumber: props.surahNumber, ayahs: ayahs.value })})`
}

async function shareImage() {
  const file = imageBlob.value
  if (!file) return
  if (canShareFiles.value) {
    await navigator.share({ files: [file], title: shareTitle(), text: shareUrl() }).catch(() => {})
    return
  }
  saveImage()
}

function saveImage() {
  const file = imageBlob.value
  if (!file) return
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function shareLink() {
  const url = shareUrl()
  if (navigator.share) {
    await navigator.share({ title: shareTitle(), url }).catch(() => {})
    return
  }
  await navigator.clipboard.writeText(url)
  linkCopied.value = true
  setTimeout(() => (linkCopied.value = false), 2000)
}

</script>

<template>
  <dialog
    ref="sheet"
    aria-labelledby="share-sheet-title"
    class="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-[#1c1b18] p-0 text-ink backdrop:bg-black/60 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[min(94dvh,60rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:shadow-2xl"
    @cancel.prevent="close"
  >
    <!-- Full-bleed preview; tapping it closes the open tool, or hides every control -->
    <div
      class="absolute inset-0 flex items-center justify-center px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"
      @click="onPreviewTap"
    >
      <canvas
        ref="canvas"
        class="block max-h-full max-w-full rounded-2xl bg-white/5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]"
        width="1080"
        height="1920"
      />
      <div v-if="loading && !ayahs.length" class="absolute inset-0 grid place-items-center text-white/80">
        <InkSpinner />
      </div>
      <div v-if="loadError" class="absolute inset-0 grid place-items-center px-10 text-center text-sm text-white/80">
        {{ t('shareImage.load_error') }}
      </div>
    </div>

    <Transition
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-150"
    >
      <div v-show="!chromeHidden" class="pointer-events-none absolute inset-0 flex flex-col">
        <!-- Top bar -->
        <div class="pointer-events-auto flex items-center gap-2 bg-linear-to-b from-black/45 to-transparent px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-6">
          <button class="grid size-10 place-items-center rounded-full text-white" :class="glassButton" :aria-label="t('shareImage.close')" @click="close">
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          <h2 id="share-sheet-title" tabindex="-1" class="flex-1 text-[0.9375rem] font-semibold text-white outline-none [text-shadow:0_1px_6px_rgba(0,0,0,0.4)]">{{ t('shareImage.title') }}</h2>
          <button
            class="grid size-10 place-items-center rounded-full text-white" :class="glassButton"
            :aria-label="linkCopied ? t('shareImage.link_copied') : t('shareImage.share_link')"
            :title="linkCopied ? t('shareImage.link_copied') : t('shareImage.share_link')"
            @click="shareLink"
          >
            <svg v-if="!linkCopied" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
            <svg v-else class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5" /></svg>
          </button>
          <button
            class="grid size-10 place-items-center rounded-full text-white disabled:opacity-40" :class="glassButton"
            :disabled="!imageBlob"
            :aria-label="t('shareImage.save_image')"
            :title="t('shareImage.save_image')"
            @click="saveImage"
          >
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M20 15v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4" /></svg>
          </button>
        </div>

        <p v-if="overflow" class="pointer-events-auto mx-auto mt-1 max-w-[20rem] rounded-xl bg-black/55 px-3 py-2 text-center text-xs text-white backdrop-blur-md">{{ t(format === 'story' ? 'shareImage.too_long_story' : 'shareImage.too_long') }}</p>

        <div class="flex-1" />

        <!-- Bottom controls -->
        <div class="pointer-events-auto bg-linear-to-t from-black/50 via-black/25 to-transparent pt-10 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div v-if="activeTool" class="mx-3 mb-3 rounded-[1.75rem] p-3.5" :class="glassPanel">
        <div class="mb-2 flex items-baseline justify-between px-1">
          <p class="text-[13px] font-semibold text-ink">{{ t(`shareImage.tool_${activeTool}`) }}</p>
          <p v-if="activeTool === 'background'" class="text-xs text-ink-muted">{{ t(presetId === 'custom' ? 'shareImage.custom_bg' : `shareImage.bg_${presetId}`) }}</p>
          <p v-if="activeTool === 'ayahs'" class="text-xs text-ink-muted tabular-nums">
            {{ fromAyah === toAyah ? t('shareImage.range_one', { n: fromAyah }) : t('shareImage.range_many', { from: fromAyah, to: toAyah, count: toAyah - fromAyah + 1 }) }}
          </p>
        </div>

        <div v-if="activeTool === 'ayahs'">
          <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div v-for="wheel in ayahWheels" :key="wheel.id" :class="wheel.id === 'to' && 'col-start-3'">
              <p class="pb-1 text-center text-[11px] text-ink-muted">{{ t(`shareImage.${wheel.id}`) }}</p>
              <div class="relative rounded-2xl bg-white/35">
                <div class="pointer-events-none absolute inset-x-1.5 top-1/2 h-[34px] -translate-y-1/2 rounded-xl bg-white/85 shadow-[0_1px_3px_rgba(0,0,0,0.08)]" />
                <WheelPicker
                  :key="wheel.id === 'to' ? fromAyah : 'from'"
                  class="relative"
                  :model-value="wheel.id === 'from' ? fromAyah : toAyah"
                  :options="wheel.id === 'from' ? fromWheel : toWheel"
                  :label="t(`shareImage.${wheel.id}`)"
                  :item-height="34"
                  :visible-rows="3"
                  @update:model-value="wheel.id === 'from' ? (fromAyah = $event) : (toAyah = $event)"
                />
              </div>
            </div>
            <span class="col-start-2 row-start-1 pt-5 text-ink-muted">–</span>
          </div>
          <p class="mt-2 px-1 text-[11px] text-ink-muted">{{ t('shareImage.max_ayahs', { n: MAX_AYAHS }) }}</p>
        </div>

        <ul v-else-if="activeTool === 'source'" role="listbox" :aria-label="t('shareImage.source')" class="-mx-1 max-h-56 overflow-y-auto overscroll-contain [scrollbar-width:none]">
          <li v-for="src in readerSettings.translationSources" :key="src.id">
            <button
              role="option"
              :aria-selected="src.id === sourceId"
              class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition"
              :class="src.id === sourceId ? 'bg-white/80 font-medium text-ink shadow-sm' : 'text-ink-soft hover:bg-white/40'"
              @click="sourceId = src.id"
            >
              <span class="min-w-0 flex-1 leading-snug">{{ src.name }}</span>
              <svg v-if="src.id === sourceId" class="size-4 shrink-0 text-sage-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </button>
          </li>
        </ul>

        <div v-else-if="activeTool === 'show'" class="flex rounded-full bg-black/[0.07] p-1">
          <button
            class="flex-1 rounded-full py-2 text-sm transition"
            :class="showArabic ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-soft'"
            :aria-pressed="showArabic"
            @click="toggleArabic"
          >{{ t('shareImage.arabic') }}</button>
          <button
            class="flex-1 rounded-full py-2 text-sm transition"
            :class="showTranslation ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-soft'"
            :aria-pressed="showTranslation"
            @click="toggleTranslation"
          >{{ t('shareImage.translation') }}</button>
        </div>

        <div v-else-if="activeTool === 'format'" class="flex rounded-full bg-black/[0.07] p-1">
          <button
            v-for="f in formats"
            :key="f.id"
            class="flex-1 rounded-full py-2 text-sm transition"
            :class="format === f.id ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-soft'"
            @click="format = f.id"
          >{{ t(`shareImage.format_${f.id}`) }}</button>
        </div>

        <div v-else-if="activeTool === 'size'" class="flex rounded-full bg-black/[0.07] p-1">
          <button
            v-for="sz in textScales"
            :key="sz.id"
            class="flex-1 rounded-full py-2 transition"
            :class="[textScale === sz.value ? 'bg-white font-medium text-ink shadow-sm' : 'text-ink-soft', { s: 'text-xs', m: 'text-sm', l: 'text-base' }[sz.id]]"
            @click="textScale = sz.value"
          >{{ t(`shareImage.size_${sz.id}`) }}</button>
        </div>

        <div v-else-if="activeTool === 'background'" class="grid grid-cols-7 justify-items-center gap-y-2.5 py-1">
          <button
            v-for="p in presets"
            :key="p.id"
            class="size-9 rounded-full shadow-sm transition"
            :class="presetId === p.id ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: meshCss(p.background) }"
            :aria-label="t(`shareImage.bg_${p.id}`)"
            :title="t(`shareImage.bg_${p.id}`)"
            @click="presetId = p.id"
          />
          <label
            class="relative size-9 cursor-pointer rounded-full shadow-sm transition"
            :class="presetId === 'custom' ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: presetId === 'custom' ? meshCss(background) : 'conic-gradient(#e9a77f, #f0c27b, #9cc5a1, #2a9d8f, #3d5a80, #7b4f9e, #c7627a, #e9a77f)' }"
            :title="t('shareImage.custom_bg')"
          >
            <input
              v-model="customBg"
              type="color"
              class="absolute inset-0 size-full cursor-pointer opacity-0"
              :aria-label="t('shareImage.custom_bg')"
              @input="presetId = 'custom'"
              @click="presetId = 'custom'"
            >
          </label>
        </div>

        <div v-else-if="activeTool === 'text'" class="-mx-4 flex items-center justify-between gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
          <button
            class="h-9 shrink-0 rounded-full bg-white/70 px-3 text-xs shadow-sm transition"
            :class="customText === null ? 'font-medium ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : 'text-ink-muted'"
            @click="customText = null"
          >{{ t('shareImage.auto') }}</button>
          <button
            v-for="c in textSwatches"
            :key="c"
            class="size-9 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(43,41,37,0.14)] transition"
            :class="customText === c ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: c }"
            :aria-label="c"
            @click="customText = c"
          />
          <label
            class="relative size-9 shrink-0 cursor-pointer rounded-full shadow-sm"
            :class="customText && !textSwatches.includes(customText) ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: customText && !textSwatches.includes(customText) ? customText : 'conic-gradient(#ffffff, #f0d28c, #c7627a, #3f5848, #2b2925, #ffffff)' }"
            :title="t('shareImage.custom_text')"
          >
            <input
              type="color"
              class="absolute inset-0 size-full cursor-pointer opacity-0"
              :value="customText ?? textColor"
              :aria-label="t('shareImage.custom_text')"
              @input="customText = ($event.target as HTMLInputElement).value"
            >
          </label>
        </div>
          </div>

          <div class="grid grid-cols-7 px-2">
            <button
              v-for="tool in tools"
              :key="tool.id"
              class="flex min-w-0 flex-col items-center gap-1"
              :aria-pressed="activeTool === tool.id"
              @click="pickTool(tool.id)"
            >
              <span
                class="grid size-11 place-items-center rounded-full transition"
                :class="activeTool === tool.id ? glassButtonActive : glassButton"
              >
                <svg v-if="tool.icon" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path v-for="(d, i) in tool.icon" :key="i" :d="d" />
                </svg>
                <span v-else-if="tool.id === 'background'" class="size-6 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,0.85)]" :style="{ background: meshCss(background) }" />
                <span
                  v-else
                  class="grid size-6 place-items-center rounded-full text-[13px] leading-none font-semibold shadow-[0_0_0_1.5px_rgba(255,255,255,0.85)]"
                  :style="{ background: meshCss(background), color: textColor }"
                >ก</span>
              </span>
              <span class="text-[11px] whitespace-nowrap text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.5)]" :class="activeTool === tool.id && 'font-semibold'">{{ t(`shareImage.tool_${tool.id}`) }}</span>
            </button>
          </div>

          <div class="px-4 pt-3">
            <button
              class="flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.9375rem] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60" :class="glassButtonActive"
              :disabled="!imageBlob"
              @click="shareImage"
            >
              <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M20 15v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4" /></svg>
              {{ canShareFiles ? t('shareImage.share_image') : t('shareImage.save_image') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <button
      v-if="chromeHidden"
      class="absolute inset-0 size-full cursor-zoom-out"
      :aria-label="t('shareImage.show_controls')"
      @click="chromeHidden = false"
    />
  </dialog>
</template>
