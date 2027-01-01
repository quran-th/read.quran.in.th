<script setup lang="ts">
import { quranWordsUrl } from "~/utils/quranWordsUrl";
import { shared } from "~/composables/useTrack";
import type { QuranVerseEntry } from '~/types/quran'
import { type AyahFootnote, ayahTextParts } from '~/composables/useAyahActions'
import WheelPicker from '~/components/reading/WheelPicker.vue'
import { SHARE_PRESETS, meshCss } from '~/utils/sharePresets'
import { useReaderSettingsStore } from '~/stores/readerSettingsStore'
import { DEFAULT_RECITER_ID, useRecitationStore } from '~/stores/recitationStore'
import {
  type ShareCardAyah,
  type ShareCardBackground,
  type ShareCardFormat,
  backgroundFromColor,
  loadQcfPages,
  loadShareCardFonts,
  qcfFamily,
  luminance,
  renderShareCard,
  shareCardReference,
  stripFootnoteMarkers,
  thaiTokens,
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

const textSwatches = ['#ffffff', '#fbf3dc', '#f0d28c', '#2b2925', '#3f5848', '#4a2f3d']

type Tool = 'ayahs' | 'source' | 'show' | 'lines' | 'format' | 'size' | 'background' | 'text'
type Mode = 'image' | 'text'
const mode = useState<Mode>('share-sheet-mode', () => 'image')
const modes: Mode[] = ['image', 'text']
const allTools: { id: Tool; icon?: string[] }[] = [
  { id: 'ayahs', icon: ['M4 6h16', 'M4 12h16', 'M4 18h10'] },
  { id: 'source', icon: ['m5 8 6 6', 'm4 14 6-6 2-3', 'M2 5h12', 'M7 2h1', 'm22 22-5-10-5 10', 'M14 18h6'] },
  { id: 'show', icon: ['M4 7V4h16v3', 'M9 20h6', 'M12 4v16'] },
  { id: 'lines', icon: ['M3 6h18', 'M3 12h15a3 3 0 1 1 0 6h-4', 'm16 16-2 2 2 2', 'M3 18h7'] },
  { id: 'format', icon: ['M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z'] },
  { id: 'size', icon: ['M3 18 7.5 6 12 18', 'M4.6 14h5.8', 'M14 18l3.5-9 3.5 9', 'M15.2 15h4.6'] },
  { id: 'background' },
  { id: 'text' },
]
const textTools: Tool[] = ['ayahs', 'source', 'show']
const tools = computed(() => (mode.value === 'text' ? allTools.filter((tool) => textTools.includes(tool.id)) : allTools))
const activeTool = ref<Tool | null>(null)
watch(mode, (m) => {
  if (m === 'text' && activeTool.value && !textTools.includes(activeTool.value)) activeTool.value = null
})

const toolRow = ref<HTMLElement | null>(null)
const toolEdges = ref({ start: false, end: false })
function updateToolEdges() {
  const el = toolRow.value
  if (!el) return
  toolEdges.value = { start: el.scrollLeft > 2, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 }
}
// The row shows five and a half tools; the cut one plus a light fade says it can be swiped
const toolRowMask = computed(() => {
  const { start, end } = toolEdges.value
  if (isDesktop.value || (!start && !end)) return {}
  const mask = `linear-gradient(to right, ${start ? 'transparent 0, black 5rem' : 'black 0'}, ${end ? 'black calc(100% - 5rem), transparent 100%' : 'black 100%'})`
  return { maskImage: mask, WebkitMaskImage: mask }
})
let toolRowObserver: ResizeObserver | undefined
watch(toolRow, (el) => {
  toolRowObserver?.disconnect()
  if (!el) return
  toolRowObserver = new ResizeObserver(updateToolEdges)
  toolRowObserver.observe(el)
})
onBeforeUnmount(() => toolRowObserver?.disconnect())
const chromeHidden = ref(false)

// iOS-style glass: translucent fill, heavy blur with boosted saturation, a bright top rim
const glassButton = 'bg-white/18 text-white backdrop-blur-xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.55),inset_0_0_0_1px_rgba(255,255,255,0.22),0_8px_24px_-8px_rgba(0,0,0,0.4)] hover:bg-white/28'
const glassButtonActive = 'bg-white/85 text-ink backdrop-blur-xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(255,255,255,0.6),0_8px_24px_-8px_rgba(0,0,0,0.45)]'
const glassPanel = 'bg-white/62 text-ink backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.9),inset_0_0_0_1px_rgba(255,255,255,0.5),0_16px_40px_-12px_rgba(0,0,0,0.5)]'
const deskButton = 'bg-paper-tray/60 text-ink-icon hover:bg-paper-tray hover:text-ink'
const deskButtonActive = 'bg-sage-600 text-white shadow-sm'

// Desktop moves the controls into a side panel beside the preview instead of over it
const isDesktop = useDesktopLayout()
const chromeButton = computed(() => (isDesktop.value ? deskButton : glassButton))
const toolButton = (id: Tool) =>
  activeTool.value === id
    ? (isDesktop.value ? deskButtonActive : glassButtonActive)
    : (isDesktop.value ? deskButton : glassButton)

function onPreviewTap() {
  if (isDesktop.value) return
  if (activeTool.value) activeTool.value = null
  else chromeHidden.value = true
}
function pickTool(id: Tool) {
  activeTool.value = activeTool.value === id ? null : id
}

// icon is the ratio drawn as a small outline, in px
const formats: { id: ShareCardFormat; ratio: string; icon: [number, number] }[] = [
  { id: 'story', ratio: '9:16', icon: [14, 24] },
  { id: 'post', ratio: '4:5', icon: [19, 24] },
  { id: 'square', ratio: '1:1', icon: [22, 22] },
  { id: 'landscape', ratio: '4:3', icon: [26, 20] },
  { id: 'wide', ratio: '16:9', icon: [28, 16] },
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
/** Reader-chosen breaks: only where lines start changes, never the words themselves */
const lineBreaks = ref<ReadonlySet<number>>(new Set())

const versesCount = ref<number>(0)
const surahMeaning = ref<string | undefined>()
const ayahs = ref<ShareCardAyah[]>([])
const loading = ref(false)
const loadError = ref(false)
const overflow = ref(false)
const imageBlob = ref<File | null>(null)
const linkCopied = ref(false)
const imageCopied = ref(false)
const textCopied = ref(false)
const footnotesByAyah = ref(new Map<number, AyahFootnote[]>())

// Text mode keeps its own switches: Arabic and translation can't both be off; footnotes need the translation
const textArabic = ref(true)
const textTranslation = ref(true)
const textFootnotes = ref(true)
const textReference = ref(true)

const background = computed<ShareCardBackground>(() =>
  presetId.value === 'custom'
    ? backgroundFromColor(customBg.value)
    : SHARE_PRESETS.find((p) => p.id === presetId.value)!.background,
)
const autoText = computed(() => {
  if (presetId.value !== 'custom') return SHARE_PRESETS.find((p) => p.id === presetId.value)!.text
  return luminance(customBg.value) > 0.4 ? '#2b2925' : '#ffffff'
})
const textColor = computed(() => customText.value ?? autoText.value)

const lineTokens = computed(() => thaiTokens(ayahs.value).map((token) => token.replace(/\u00A0/g, ' ')))
function toggleBreak(i: number) {
  const next = new Set(lineBreaks.value)
  if (next.has(i)) next.delete(i)
  else next.add(i)
  lineBreaks.value = next
}
watch(ayahs, () => (lineBreaks.value = new Set()))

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
const hasFootnotes = computed(() => [...footnotesByAyah.value.values()].some((f) => f.length))
const showRows = computed(() => mode.value === 'text'
  ? [
      { id: 'arabic', on: textArabic.value, locked: textArabic.value && !textTranslation.value, toggle: () => textTranslation.value && (textArabic.value = !textArabic.value) },
      { id: 'translation', on: textTranslation.value, locked: textTranslation.value && !textArabic.value, toggle: () => textArabic.value && (textTranslation.value = !textTranslation.value) },
      ...(hasFootnotes.value ? [{ id: 'footnotes', on: textFootnotes.value && textTranslation.value, locked: !textTranslation.value, toggle: () => textTranslation.value && (textFootnotes.value = !textFootnotes.value) }] : []),
      { id: 'reference', on: textReference.value, locked: false, toggle: () => (textReference.value = !textReference.value) },
    ]
  : [
      { id: 'arabic', on: showArabic.value, locked: showArabic.value && !showTranslation.value, toggle: toggleArabic },
      { id: 'translation', on: showTranslation.value, locked: showTranslation.value && !showArabic.value, toggle: toggleTranslation },
    ])
function toggleTranslation() {
  if (showTranslation.value && !showArabic.value) return
  showTranslation.value = !showTranslation.value
}

// Word glyphs per surah: the same static file the reader loads, cached across opens
const wordFiles = new Map<number, Promise<QuranVerseEntry[]>>()
function surahWords(surah: number) {
  let pending = wordFiles.get(surah)
  if (!pending) {
    pending = fetch(quranWordsUrl(assetsBaseUrl, surah)).then((r) => (r.ok ? r.json() : []))
    pending.catch(() => wordFiles.delete(surah))
    wordFiles.set(surah, pending)
  }
  return pending
}

interface ApiVerse { verseNumber: number; content: string; translation: string; footnotes?: AyahFootnote[] }
interface ApiSurah { verses_count: number; sourceId: number; name_meaning_thai?: string; verses: ApiVerse[] }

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
    surahMeaning.value = res.data.name_meaning_thai || undefined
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
    footnotesByAyah.value = new Map(res.data.verses.map((v) => [v.verseNumber, v.footnotes ?? []]))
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
    { surahName: props.surahName ?? '', surahMeaning: surahMeaning.value, surahNumber: props.surahNumber, ayahs: ayahs.value, sourceName: sourceName.value },
    {
      format: format.value,
      background: background.value,
      textColor: textColor.value,
      showArabic: showArabic.value,
      showTranslation: showTranslation.value,
      textScale: textScale.value,
      lineBreaks: lineBreaks.value,
    },
  )
  overflow.value = result.overflow
  // Built ahead of the tap: iOS drops the share gesture if the click handler awaits toBlob
  imageBlob.value = null
  clearTimeout(blobTimer)
  blobTimer = setTimeout(() => {
    const target = canvas.value
    // JPEG: the background grain makes a PNG of the card about 2 MB; at this quality the text stays crisp
    target?.toBlob((blob) => {
      if (blob && target === canvas.value) imageBlob.value = new File([blob], fileName(), { type: 'image/jpeg' })
    }, 'image/jpeg', 0.92)
  }, 200)
}

function fileName() {
  const range = fromAyah.value === toAyah.value ? `${fromAyah.value}` : `${fromAyah.value}-${toAyah.value}`
  return `quran-in-th-${props.surahNumber}-${range}.jpg`
}

watch([fromAyah, toAyah, sourceId], () => {
  if (props.visible) loadAyahs()
})
watch([ayahs, format, background, textColor, showArabic, showTranslation, textScale, sourceName, lineBreaks], () => draw(), { flush: 'post' })

async function openSheet() {
  const root = document.documentElement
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
}

watch(() => props.visible, (open) => {
  if (open) {
    openSheet()
    return
  }
  if (sheet.value?.open) sheet.value.close()
  document.documentElement.style.overflow = ''
})

// Lazily mounted on the first share tap with visible already true: the <dialog> exists only from here
onMounted(() => {
  if (props.visible) openSheet()
})

onBeforeUnmount(() => {
  clearTimeout(blobTimer)
  document.documentElement.style.overflow = ''
})

function close() {
  emit('update:visible', false)
}

// Desktop browsers' share menus (Safari's Reading List, AirDrop…) don't help here; a mouse gets copy and download instead
const isTouch = () => window.matchMedia('(pointer: coarse)').matches

const canShareFiles = computed(() => {
  if (!import.meta.client || !imageBlob.value || !navigator.canShare || !isTouch()) return false
  return navigator.canShare({ files: [imageBlob.value] })
})

/** The card's design rides along only for an image share, where the link preview (og:image) shows it */
function shareUrl(withCard = true) {
  const params = new URLSearchParams()
  const source = readerSettings.translationSources.find((s) => s.id === sourceId.value)
  if (sourceId.value && !source?.is_default) params.set('translation', String(sourceId.value))
  if (recitation.reciterId !== DEFAULT_RECITER_ID) params.set('reciter', String(recitation.reciterId))
  if (toAyah.value > fromAyah.value) params.set('to', String(toAyah.value))
  if (withCard) {
    params.set('bg', presetId.value === 'custom' ? customBg.value.slice(1).toLowerCase() : presetId.value)
    if (customText.value) params.set('tc', customText.value.slice(1).toLowerCase())
  }
  params.set('utm_source', 'share')
  const query = params.toString()
  return `${window.location.origin}/${props.surahNumber}/${fromAyah.value}${query ? `?${query}` : ''}`
}

function shareTitle() {
  return `${props.surahName ?? ''} (${shareCardReference({ surahName: '', surahNumber: props.surahNumber, ayahs: ayahs.value })})`
}

// A bare link reads as spam in a post or chat; lead with the ayah and its reference
function sharePostText() {
  const text = ayahs.value.map((a) => stripFootnoteMarkers(a.translation)).filter(Boolean).join(' ')
  return [text && `“${text}”`, shareTitle()].filter(Boolean).join('\n')
}

const textParts = computed(() => {
  if (!import.meta.client || !ayahs.value.length) return null
  return ayahTextParts({
    surahNumber: props.surahNumber,
    surahName: props.surahName,
    sourceName: sourceName.value,
    url: shareUrl(false),
    verses: ayahs.value.map((a) => ({
      verseNumber: a.verseNumber,
      content: a.arabicText,
      translation: a.translation,
      footnotes: footnotesByAyah.value.get(a.verseNumber),
    })),
    arabic: textArabic.value,
    translation: textTranslation.value,
    footnotes: textFootnotes.value,
    reference: textReference.value,
  })
})

const canShareText = computed(() => import.meta.client && !!navigator.share && isTouch())

async function shareText() {
  const text = textParts.value?.text
  if (!text) return
  // Facebook, Messenger and LINE keep only the link from shared text, so the text also goes to the
  // clipboard to paste into the post. Both start in the same tap, before share takes the user activation.
  navigator.clipboard?.writeText(text).then(() => {
    textCopied.value = true
    setTimeout(() => (textCopied.value = false), 2000)
  }, () => {})
  // Text only, no url field: the link is already in the text and some apps would add it twice
  const done = await navigator.share({ text }).then(() => true, () => false)
  if (done) shared('text')
}

async function copyText() {
  const text = textParts.value?.text
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
  }
  catch {
    return
  }
  shared('text')
  textCopied.value = true
  setTimeout(() => (textCopied.value = false), 2000)
}

async function shareImage() {
  const file = imageBlob.value
  if (!file) return
  if (canShareFiles.value) {
    const done = await navigator.share({ files: [file], title: shareTitle(), text: shareUrl() }).then(() => true, () => false)
    if (done) shared('image')
    return
  }
  shared('image')
  saveImage()
}

async function saveImage() {
  const file = imageBlob.value
  if (!file) return
  // Phones save downloads to Files, where photo pickers (Facebook, Instagram) can't see them.
  // A share with only the image offers "Save Image", which puts it in the photo library.
  if (canShareFiles.value) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// The bottom button already saves the image on desktop, so the corner one copies it for pasting into a chat or doc
const canCopyImage = computed(() => import.meta.client && !isTouch() && 'ClipboardItem' in window && !!navigator.clipboard?.write)

async function copyImage() {
  const file = imageBlob.value
  if (!file) return
  try {
    await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })])
  }
  catch {
    return
  }
  shared('image')
  imageCopied.value = true
  setTimeout(() => (imageCopied.value = false), 2000)
}

async function shareLink() {
  const url = shareUrl()
  if (navigator.share && isTouch()) {
    const done = await navigator.share({ title: shareTitle(), text: sharePostText(), url }).then(() => true, () => false)
    if (done) shared('link')
    return
  }
  await navigator.clipboard.writeText(`${sharePostText()}\n\n${url}`)
  shared('link')
  linkCopied.value = true
  setTimeout(() => (linkCopied.value = false), 2000)
}

</script>

<template>
  <dialog
    ref="sheet"
    aria-labelledby="share-sheet-title"
    class="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-[#1c1b18] p-0 text-ink backdrop:bg-black/60 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[min(94dvh,60rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:shadow-2xl lg:open:grid lg:h-[min(90dvh,48rem)] lg:w-[min(94vw,66rem)] lg:max-w-none lg:grid-cols-[minmax(0,1fr)_23rem] lg:bg-paper-surround"
    @cancel.prevent="close"
  >
    <!-- Full-bleed preview; tapping it closes the open tool, or hides every control -->
    <div
      class="absolute inset-0 flex items-center justify-center px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:relative lg:inset-auto lg:min-h-0 lg:p-8"
      @click="onPreviewTap"
    >
      <!-- Kept mounted in text mode: draw() needs the canvas, and switching back changes no watched data -->
      <canvas
        v-show="mode === 'image'"
        ref="canvas"
        class="block max-h-full max-w-full rounded-2xl bg-white/5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]"
        width="1080"
        height="1920"
      />
      <!-- Padded past the phone's overlaid top bar and bottom controls so every line can scroll clear of them -->
      <div
        v-if="mode === 'text' && textParts"
        class="absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-[calc(env(safe-area-inset-top)+8rem)] pb-[calc(env(safe-area-inset-bottom)+15rem)] [mask-image:linear-gradient(to_bottom,transparent_calc(env(safe-area-inset-top)+6.5rem),black_calc(env(safe-area-inset-top)+8rem))] [scrollbar-width:none] lg:px-8 lg:py-8 lg:[mask-image:none]"
      >
        <article
          data-share-text-preview
          class="mx-auto flex max-w-xl flex-col gap-5 rounded-2xl bg-paper-pill px-5 py-6 text-ink shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] select-text lg:my-auto lg:px-7 lg:py-7 lg:shadow-[0_12px_40px_-16px_rgba(70,55,30,0.35)]"
          @click.stop
        >
          <div v-if="textParts.arabic.length" dir="rtl" lang="ar" class="flex flex-col gap-1 text-right text-[1.35rem] leading-[2.5] text-ink-strong md:text-[1.85rem] lg:text-[2.1rem]">
            <p v-for="a in ayahs" :key="a.verseNumber" class="flex flex-wrap">
              <template v-if="a.glyphs.length">
                <span v-for="(g, i) in a.glyphs" :key="i" :style="{ fontFamily: qcfFamily(g.page) }">{{ g.code }}</span>
              </template>
              <span v-else class="font-arabic">{{ a.arabicText }}</span>
            </p>
          </div>
          <div v-if="textParts.translation.length" class="flex flex-col gap-2 font-reading text-[1.0625rem] leading-8 text-ink-soft">
            <p v-for="(line, i) in textParts.translation" :key="i"><ThaiText :text="line" /></p>
          </div>
          <ol v-if="textParts.notes.length" class="flex flex-col gap-1.5 font-reading text-sm leading-6 text-ink-muted">
            <li aria-hidden="true" class="tracking-widest text-ink-muted/50 select-none">------</li>
            <li v-for="(note, i) in textParts.notes" :key="i"><ThaiText :text="note" /></li>
          </ol>
          <div v-if="textParts.reference" class="flex flex-col gap-0.5 text-[13px] leading-5 text-ink-muted">
            <p><ThaiText :text="textParts.reference" /></p>
            <p class="break-all text-sage-700">{{ textParts.url }}</p>
          </div>
          <button
            class="-mb-2 hidden h-11 min-w-11 items-center lg:flex justify-center gap-2 self-end rounded-full bg-paper-tray/60 px-4 text-sm font-semibold text-ink-icon outline-none transition hover:bg-paper-tray hover:text-ink focus-visible:ring-2 focus-visible:ring-sage-600"
            @click="copyText"
          >
            <svg v-if="!textCopied" class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
            <svg v-else class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5" /></svg>
            <span aria-live="polite">{{ textCopied ? t('shareImage.text_copied') : t('shareImage.copy_short') }}</span>
          </button>
        </article>
      </div>
      <!-- The empty canvas already holds the card's box; these lines stand in for its Arabic and translation -->
      <div v-if="loading && !ayahs.length && mode === 'image'" aria-busy="true" class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-[22%] lg:px-[30%]">
        <span class="sr-only">กำลังเตรียมภาพ</span>
        <UiSkeleton v-for="w in ['100%', '88%', '64%']" :key="w" tone="dark" class="h-6 rounded-full lg:bg-paper-tray" :style="{ width: w }" />
        <UiSkeleton tone="dark" class="mt-5 h-3.5 w-[92%] rounded-full lg:bg-paper-tray" />
        <UiSkeleton v-for="w in ['84%', '90%', '52%']" :key="w" tone="dark" class="h-3.5 rounded-full lg:bg-paper-tray" :style="{ width: w }" />
      </div>
      <div v-else-if="loading && !ayahs.length" aria-busy="true" class="pointer-events-none absolute inset-x-0 top-0 px-4 pt-[calc(env(safe-area-inset-top)+8rem)] lg:px-8 lg:pt-8">
        <span class="sr-only">กำลังโหลดข้อความ</span>
        <div class="mx-auto flex max-w-xl flex-col gap-3 rounded-2xl bg-paper-pill px-5 py-6 lg:px-7 lg:py-7">
          <UiSkeleton v-for="w in ['100%', '76%']" :key="w" tone="surface-2" class="ml-auto h-7 rounded-full" :style="{ width: w }" />
          <UiSkeleton v-for="w in ['94%', '88%', '60%']" :key="w" tone="surface-2" class="mt-1 h-4 rounded-full" :style="{ width: w }" />
        </div>
      </div>
      <div v-if="loadError" class="absolute inset-0 grid place-items-center px-10 text-center text-sm text-white/80 lg:text-ink-muted">
        {{ t('shareImage.load_error') }}
      </div>
    </div>

    <Transition
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-150"
    >
      <div v-show="!chromeHidden || isDesktop" class="pointer-events-none absolute inset-0 flex flex-col lg:pointer-events-auto lg:static lg:min-h-0 lg:bg-paper-pill lg:shadow-[-12px_0_32px_-20px_rgba(70,55,30,0.35)]">
        <!-- Top bar -->
        <div class="pointer-events-auto flex items-center gap-2 bg-linear-to-b to-transparent px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-6 lg:bg-none lg:px-5 lg:pt-5 lg:pb-3" :class="mode === 'text' ? 'from-[#1c1b18]' : 'from-black/45'">
          <button class="tap-target relative grid size-10 place-items-center rounded-full lg:order-last" :class="chromeButton" :aria-label="t('shareImage.close')" @click="close">
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          <h2 id="share-sheet-title" tabindex="-1" class="flex-1 text-[0.9375rem] font-semibold text-white outline-none [text-shadow:0_1px_6px_rgba(0,0,0,0.4)] lg:text-base lg:text-ink lg:[text-shadow:none]">{{ t(mode === 'text' ? 'shareImage.title_text' : 'shareImage.title') }}</h2>
          <button
            class="tap-target relative grid size-10 place-items-center rounded-full" :class="chromeButton"
            :aria-label="linkCopied ? t('shareImage.link_copied') : t('shareImage.share_link')"
            :title="linkCopied ? t('shareImage.link_copied') : t('shareImage.share_link')"
            @click="shareLink"
          >
            <svg v-if="!linkCopied" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
            <svg v-else class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5" /></svg>
          </button>
          <template v-if="mode === 'image'">
          <button
            v-if="canCopyImage"
            class="tap-target relative grid size-10 place-items-center rounded-full disabled:opacity-40" :class="chromeButton"
            :disabled="!imageBlob"
            :aria-label="imageCopied ? t('shareImage.image_copied') : t('shareImage.copy_image')"
            :title="imageCopied ? t('shareImage.image_copied') : t('shareImage.copy_image')"
            @click="copyImage"
          >
            <svg v-if="!imageCopied" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
            <svg v-else class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5" /></svg>
          </button>
          <button
            v-else-if="!isDesktop || canShareFiles"
            class="tap-target relative grid size-10 place-items-center rounded-full disabled:opacity-40" :class="chromeButton"
            :disabled="!imageBlob"
            :aria-label="t('shareImage.save_image')"
            :title="t('shareImage.save_image')"
            @click="saveImage"
          >
            <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M20 15v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4" /></svg>
          </button>
          </template>
        </div>

        <div class="pointer-events-auto mx-auto lg:mx-5 lg:mb-3">
          <div
            role="tablist"
            :aria-label="t('shareImage.mode')"
            class="flex w-56 rounded-full p-1 lg:w-auto"
            :class="isDesktop ? 'bg-black/[0.07]' : 'bg-black/25 backdrop-blur-xl backdrop-saturate-[1.8] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]'"
          >
            <button
              v-for="m in modes"
              :key="m"
              role="tab"
              :aria-selected="mode === m"
              class="flex-1 rounded-full py-1.5 text-[13px] transition outline-none focus-visible:ring-2 focus-visible:ring-sage-600"
              :class="mode === m ? 'bg-white font-semibold text-ink shadow-sm' : isDesktop ? 'text-ink-soft hover:text-ink' : 'text-white/90'"
              @click="mode = m"
            >{{ t(`shareImage.mode_${m}`) }}</button>
          </div>
        </div>

        <p v-if="overflow && mode === 'image'" class="pointer-events-auto mx-auto mt-1 max-w-[20rem] rounded-xl bg-black/55 px-3 py-2 text-center text-xs text-white backdrop-blur-md lg:mx-5 lg:mt-0 lg:mb-2 lg:max-w-none lg:bg-paper-tint lg:text-left lg:text-ink-soft lg:backdrop-blur-none">{{ t(format === 'story' ? 'shareImage.too_long_story' : 'shareImage.too_long') }}</p>

        <div class="flex-1 lg:hidden" />

        <!-- Bottom controls; the side panel on desktop -->
        <!-- The text card is light, so on a phone the controls over it need a darker fade than over the image -->
        <div
          class="pointer-events-auto bg-linear-to-t to-transparent pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:bg-none lg:pt-0 lg:pb-5"
          :class="mode === 'text' ? 'from-[#1c1b18] via-[#1c1b18]/85 pt-16' : 'from-black/50 via-black/25 pt-10'"
        >
          <div class="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-3 lg:[scrollbar-width:none]">
          <section
            v-if="activeTool"
            :class="isDesktop ? 'px-2 py-3' : ['mx-3 mb-3 rounded-[1.75rem] p-3.5', glassPanel]"
          >
        <div class="mb-2 flex items-baseline justify-between px-1">
          <p class="text-[13px] font-semibold text-ink">{{ t(`shareImage.tool_${activeTool}`) }}</p>
          <p v-if="activeTool === 'background'" class="text-xs text-ink-muted">{{ t(presetId === 'custom' ? 'shareImage.custom_bg' : `shareImage.bg_${presetId}`) }}</p>
          <p v-if="activeTool === 'text'" class="text-xs text-ink-muted">{{ t(customText === null ? 'shareImage.auto' : 'shareImage.custom_text_short') }}</p>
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
              class="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition outline-none focus-visible:ring-2 focus-visible:ring-sage-600"
              :class="src.id === sourceId ? 'bg-white/80 font-medium text-ink shadow-sm' : 'text-ink-soft hover:bg-white/40'"
              @click="sourceId = src.id"
            >
              <span class="min-w-0 flex-1 leading-snug">{{ src.name }}</span>
              <svg v-if="src.id === sourceId" class="size-4 shrink-0 text-sage-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </button>
          </li>
        </ul>

        <div v-else-if="activeTool === 'show'" class="flex flex-col gap-1">
          <button
            v-for="row in showRows"
            :key="row.id"
            role="switch"
            :aria-checked="row.on"
            :aria-disabled="row.locked"
            class="flex items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm text-ink outline-none transition hover:bg-white/40 focus-visible:ring-2 focus-visible:ring-sage-600 aria-disabled:cursor-default aria-disabled:hover:bg-transparent"
            @click="row.toggle"
          >
            {{ t(`shareImage.${row.id}`) }}
            <span
              class="relative h-7 w-12 shrink-0 rounded-full transition-colors"
              :class="[row.on ? 'bg-sage-600' : 'bg-black/15', row.locked && 'opacity-50']"
            >
              <span
                class="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform"
                :class="row.on && 'translate-x-5'"
              />
            </span>
          </button>
        </div>

        <div v-else-if="activeTool === 'lines'">
          <p v-if="!showTranslation" class="px-1 py-2 text-xs text-ink-muted">{{ t('shareImage.lines_need_translation') }}</p>
          <template v-else>
            <p class="px-1 pb-2 text-[11px] text-ink-muted">{{ t('shareImage.lines_hint') }}</p>
            <div class="max-h-48 overflow-y-auto overscroll-contain rounded-2xl bg-white/55 px-3 py-2.5 text-sm leading-8 text-ink [scrollbar-width:none]">
              <template v-for="(token, i) in lineTokens" :key="i">
                <br v-if="lineBreaks.has(i)">
                <button
                  class="rounded-md whitespace-pre-wrap outline-none transition hover:bg-sage-600/10 focus-visible:ring-2 focus-visible:ring-sage-600 disabled:hover:bg-transparent"
                  :class="lineBreaks.has(i) && 'bg-sage-600/15'"
                  :disabled="i === 0"
                  :aria-pressed="lineBreaks.has(i)"
                  @click="toggleBreak(i)"
                ><span v-if="lineBreaks.has(i)" aria-hidden="true" class="pr-0.5 text-sage-600">↵</span>{{ lineBreaks.has(i) ? token.trimStart() : token }}</button>
              </template>
            </div>
            <button
              v-if="lineBreaks.size"
              class="mt-2 rounded-full px-3 py-1.5 text-xs text-ink-soft transition hover:bg-white/50"
              @click="lineBreaks = new Set()"
            >{{ t('shareImage.lines_reset') }}</button>
          </template>
        </div>

        <div v-else-if="activeTool === 'format'" role="radiogroup" :aria-label="t('shareImage.tool_format')" class="grid grid-cols-5 gap-1">
          <button
            v-for="f in formats"
            :key="f.id"
            role="radio"
            :aria-checked="format === f.id"
            class="flex flex-col items-center gap-1 rounded-2xl pt-2.5 pb-2 outline-none transition focus-visible:ring-2 focus-visible:ring-sage-600"
            :class="format === f.id ? 'bg-white text-ink shadow-sm' : 'text-ink-soft hover:bg-white/40'"
            @click="format = f.id"
          >
            <span class="grid h-7 place-items-center">
              <span
                class="rounded-[4px] border-2 border-current"
                :class="format === f.id ? 'bg-sage-600/15 text-sage-600' : 'opacity-70'"
                :style="{ width: `${f.icon[0]}px`, height: `${f.icon[1]}px` }"
              />
            </span>
            <span class="text-xs" :class="format === f.id && 'font-medium'">{{ t(`shareImage.format_${f.id}`) }}</span>
            <span class="text-[10px] text-ink-muted tabular-nums">{{ f.ratio }}</span>
          </button>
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
            v-for="p in SHARE_PRESETS"
            :key="p.id"
            class="tap-target relative size-9 rounded-full shadow-sm transition"
            :class="presetId === p.id ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: meshCss(p.background) }"
            :aria-label="t(`shareImage.bg_${p.id}`)"
            :title="t(`shareImage.bg_${p.id}`)"
            @click="presetId = p.id"
          />
          <label
            class="tap-target relative size-9 cursor-pointer rounded-full shadow-sm transition"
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

        <div v-else-if="activeTool === 'text'" class="grid grid-cols-8 justify-items-center py-1 pointer-coarse:-mx-1.5">
          <button
            class="tap-target relative grid size-9 place-items-center rounded-full text-[15px] leading-none font-semibold shadow-sm transition"
            :class="customText === null && 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60'"
            :style="{ background: meshCss(background), color: autoText }"
            :aria-label="t('shareImage.auto')"
            :title="t('shareImage.auto')"
            @click="customText = null"
          >ก</button>
          <button
            v-for="c in textSwatches"
            :key="c"
            class="tap-target relative size-9 rounded-full shadow-[inset_0_0_0_1px_rgba(43,41,37,0.14)] transition"
            :class="customText === c ? 'ring-2 ring-sage-600 ring-offset-2 ring-offset-white/60' : ''"
            :style="{ background: c }"
            :aria-label="c"
            @click="customText = c"
          />
          <label
            class="tap-target relative size-9 cursor-pointer rounded-full shadow-sm"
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
          </section>
          </div>

          <!-- Phone: one swipeable row that fades out on whichever side has more tools; desktop: a grid -->
          <div
            ref="toolRow"
            class="-my-2 flex touch-pan-x snap-x snap-mandatory scroll-px-3 overflow-x-auto overflow-y-hidden overscroll-x-contain px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:order-first lg:my-0 lg:grid lg:snap-none lg:grid-cols-4 lg:gap-y-4 lg:overflow-visible lg:px-5 lg:pt-1 lg:pb-4"
            :class="mode === 'text' && 'justify-center lg:justify-normal'"
            :style="toolRowMask"
            @scroll.passive="updateToolEdges"
          >
            <button
              v-for="tool in tools"
              :key="tool.id"
              class="flex w-[calc((100vw_-_1.5rem)/5.5)] shrink-0 snap-start flex-col items-center gap-1 lg:w-auto lg:min-w-0"
              :aria-pressed="activeTool === tool.id"
              @click="pickTool(tool.id)"
            >
              <span
                class="grid size-11 place-items-center rounded-full transition"
                :class="toolButton(tool.id)"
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
              <span class="text-[11px] whitespace-nowrap text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.5)] lg:text-ink-soft lg:[text-shadow:none]" :class="activeTool === tool.id && 'font-semibold'">{{ t(tool.id === 'lines' ? 'shareImage.tool_lines_short' : `shareImage.tool_${tool.id}`) }}</span>
            </button>
          </div>

          <div v-if="mode === 'text'" class="flex gap-2 px-4 pt-3 lg:px-5">
            <button
              class="flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[0.9375rem] font-semibold transition active:scale-[0.99] disabled:opacity-60"
              :class="canShareText ? chromeButton : glassButtonActive"
              :disabled="!textParts"
              @click="copyText"
            >
              <svg v-if="!textCopied" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
              <svg v-else class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5" /></svg>
              <span aria-live="polite">{{ textCopied ? t('shareImage.text_copied') : t('shareImage.copy_text') }}</span>
            </button>
            <button
              v-if="canShareText"
              class="flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[0.9375rem] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60" :class="glassButtonActive"
              :disabled="!textParts"
              @click="shareText"
            >
              <UiShareIcon class="text-[19px]" :stroke="2" />
              {{ t('shareImage.share_text') }}
            </button>
          </div>
          <p v-if="mode === 'text' && canShareText" class="px-5 pt-2 text-center text-xs leading-5 text-white/75 [text-shadow:0_1px_4px_rgba(0,0,0,0.5)] lg:text-ink-muted lg:[text-shadow:none]">{{ t('shareImage.share_text_hint') }}</p>
          <div v-else-if="mode === 'image'" class="px-4 pt-3 lg:px-5">
            <button
              class="flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.9375rem] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60" :class="glassButtonActive"
              :disabled="!imageBlob"
              @click="shareImage"
            >
              <UiShareIcon class="text-[19px]" :stroke="2" />
              {{ canShareFiles ? t('shareImage.share_image') : t('shareImage.save_image') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <button
      v-if="chromeHidden && !isDesktop"
      class="absolute inset-0 size-full cursor-zoom-out"
      :aria-label="t('shareImage.show_controls')"
      @click="chromeHidden = false"
    />
  </dialog>
</template>
