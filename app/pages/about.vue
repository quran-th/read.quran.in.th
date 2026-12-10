<script setup lang="ts">
import type { LandingVerse } from '~/components/landing/LandingHero.vue'
import type { QuranWord } from '~/types/quran'

definePageMeta({ layout: false })

const title = 'อัลกุรอานแปลไทย - อ่านอัลกุรอานคู่คำอธิบายภาษาไทย'
const description = 'อ่านอัลกุรอานตัวบทอาหรับคู่กับคำอธิบายภาษาไทย ฟังเสียงอ่านทีละอายะห์ และอ่านแบบมุศฮัฟได้ทั้งบนโทรศัพท์และคอมพิวเตอร์'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: 'https://read.quran.in.th/about',
})
useHead({ link: [{ rel: 'canonical', href: 'https://read.quran.in.th/about' }] })

interface VerseResponse {
  success: boolean
  data: { verses: { verseNumber: number, content: string, translation: string }[] }
}

const apiFetch = useQuranApiFetch()

// Footnote markers like (*1*) are meaningless without the footnote text
function toVerse(res: VerseResponse | null | undefined, words: QuranWord[]): LandingVerse | null {
  const v = res?.success ? res.data.verses[0] : undefined
  if (!v?.content || !v.translation) return null
  const translation = v.translation.replace(/\s*\(?\*\d+\*\)?/g, '').trim()
  return translation ? { content: v.content, words, translation } : null
}

// Dev serves assets through a same-origin proxy path, which the server-side fetch needs as a full URL
const wordsBaseUrl = new URL(useRuntimeConfig().public.assetsBaseUrl as string, useRequestURL().origin).href.replace(/\/$/, '')

async function loadVerse(key: string, path: string, surah: number, ayah: number) {
  const { data } = await useAsyncData(key, async () => {
    const [res, words] = await Promise.all([
      apiFetch<VerseResponse>(path).catch(() => null),
      fetchAyahWords(wordsBaseUrl, surah, ayah).catch(() => [] as QuranWord[]),
    ])
    return toVerse(res, words)
  })
  return data.value ?? null
}

const [closingVerse, sampleVerse] = await Promise.all([
  loadVerse('about-verse-38-29', '/surahs/38?offset=28&limit=1', 38, 29),
  loadVerse('about-verse-2-2', '/surahs/2?offset=1&limit=1&sourceId=4', 2, 2),
])
</script>

<template>
  <div class="bg-canvas font-sans text-fg">
    <LandingHeader />
    <main>
      <LandingHero :sample="sampleVerse" />
      <LandingQuickLinks />
      <LandingFeatures />
      <LandingStudy />
      <LandingSources />
      <LandingClosing :verse="closingVerse" />
    </main>
    <LandingFooter />
  </div>
</template>
