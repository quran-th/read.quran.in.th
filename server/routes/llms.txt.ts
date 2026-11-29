import type { H3Event } from 'h3'

interface SurahMeta {
  id: number
  name_simple: string
  name_thai: string
  name_meaning_thai: string
  verses_count: number
}

type SurahList = { success: boolean; data: SurahMeta[] }

async function fetchSurahs(event: H3Event): Promise<SurahMeta[]> {
  const env = event.context.cloudflare?.env as { QURAN_API?: { fetch: (req: Request) => Promise<Response> } } | undefined
  const res = !import.meta.dev && env?.QURAN_API
    ? await env.QURAN_API.fetch(new Request('https://quran-api.internal/surahs')).then((r: Response) => r.json() as Promise<SurahList>)
    : await $fetch<SurahList>(`${useRuntimeConfig().quranApiUrl}/surahs`)
  return res.success ? res.data : []
}

/** The llmstxt.org index: what the site is and where each surah's Thai translation lives */
export default defineEventHandler(async (event) => {
  const site = getSiteConfig(event).url.replace(/\/$/, '')
  let surahs: SurahMeta[] = []
  try {
    surahs = await fetchSurahs(event)
  }
  catch (e) {
    console.error('llms.txt: failed to load surahs', e)
  }

  const lines = [
    '# อัลกุรอานแปลไทย (Thai Quran translation)',
    '',
    '> The full Quran in Arabic with Thai translations, read ayah by ayah or by Mushaf page, with recitation audio. Free and community-proofread by the Open Thai Quran Project.',
    '',
    'Each surah is at /{surah} (for example /2). Within a surah, /{surah}/{ayah} opens the Mushaf page section containing that ayah (for example /2/255 for Ayat al-Kursi). Pages are server-rendered: the Arabic text (Uthmani script), the Thai translation and its footnotes are in the HTML.',
    '',
    'Translation sources include the King Fahd Complex Thai translation and the Thai Al-Mukhtasar fi Tafsir. A source can be chosen with ?translation={id}.',
    '',
    '## Surahs',
    '',
    ...surahs.map((s) => `- [${s.id}. ${s.name_simple} — ซูเราะห์${s.name_thai} (${s.name_meaning_thai})](${site}/${s.id}): ${s.verses_count} ayahs`),
    '',
    '## Optional',
    '',
    `- [Sitemap](${site}/sitemap.xml): every reading section URL`,
    '',
  ]

  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=86400')
  return lines.join('\n')
})
