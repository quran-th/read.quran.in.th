import type { H3Event } from 'h3'

interface SurahMeta {
  id: number
  name_simple: string
  name_thai: string
  name_meaning_thai: string
  verses_count: number
}

const DATASET_URL = 'https://github.com/quran-th/quran-database'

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
    'Translation sources include the King Fahd Complex Thai translation and the Thai Al-Mukhtasar fi Tafsir. A source can be chosen with ?translation={id}: 3 is King Fahd with footnotes (the default), 4 is Al-Mukhtasar (for example /2/255?translation=4).',
    '',
    '## Markdown',
    '',
    `Every page has a plain Markdown version at the same address plus .md: ${site}/2.md is the whole surah, ${site}/2/255.md is one ayah. Each ayah has the Arabic text, the Thai translation and its footnotes. ?translation={id} works the same way (${site}/2/255.md?translation=4). The .md pages are marked noindex; the HTML pages are the canonical ones.`,
    '',
    '## Surahs',
    '',
    ...surahs.map((s) => `- [${s.id}. ${s.name_simple} — ซูเราะห์${s.name_thai} (${s.name_meaning_thai})](${site}/${s.id}): ${s.verses_count} ayahs, [Markdown](${site}/${s.id}.md)`),
    '',
    '## Data and citation',
    '',
    `- The Thai translation text comes from the quran-database repository, published as versioned CSV files with a release per change: ${DATASET_URL} (releases: ${DATASET_URL}/releases). The repository is MIT-licensed, copyright Open Thai Quran Project.`,
    '- The translations are the publishers\' own work: King Fahd Complex for the Printing of the Holy Quran (source 3, with footnotes) and Al-Mukhtasar fi Tafsir al-Quran by the Tafsir Center for Quranic Studies (source 4). The repository does not state a separate licence for each source text.',
    '- The Thai text is human-reviewed: no wording was generated or translated by software or AI, and every correction is decided by a person.',
    '- To cite, name the source and the verse, and link the page, for example: Open Thai Quran Project, Al-Mukhtasar fi Tafsir al-Quran (Thai), 2:255, ' + site + '/2/255?translation=4.',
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
