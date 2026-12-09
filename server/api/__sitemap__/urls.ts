import type { H3Event } from 'h3'
import { INDEXED_SOURCE_IDS } from '../../../shared/utils/seo'

interface MushafPage {
  page: number
  verseFrom: number
  verseTo: number
}

type LastModified = Record<string, Record<string, string>>

/** Day each verse of a source was last written; empty when the API cannot say (never guess a date) */
async function fetchLastModified(event: H3Event, sourceId: number | null): Promise<LastModified> {
  const path = `/surahs/last-modified${sourceId === null ? '' : `?sourceId=${sourceId}`}`
  try {
    const res = await quranApiGet<{ success: boolean, data: LastModified }>(event, path)
    return res.success ? res.data : {}
  }
  catch (e) {
    console.error(`Sitemap: no last-modified dates for source ${sourceId ?? 'default'}`, e)
    return {}
  }
}

/** Newest verse date inside a section; undefined unless every verse has one */
function sectionLastmod(dates: Record<string, string> | undefined, page: MushafPage | undefined): string | undefined {
  if (!dates || !page) return undefined
  let newest: string | undefined
  for (let verse = page.verseFrom; verse <= page.verseTo; verse++) {
    const day = dates[verse]
    if (!day) return undefined
    if (!newest || day > newest) newest = day
  }
  return newest
}

/**
 * Every server-rendered reading section: one URL per Mushaf page of each surah,
 * spelled exactly like the page's own canonical (/2 for a surah's first page,
 * /2/{first ayah} after that), so no sitemap entry points at a non-canonical URL.
 * Each indexed translation source repeats the section as `?translation={id}`.
 */
export default defineSitemapEventHandler(async (event) => {
  const { public: { assetsBaseUrl } } = useRuntimeConfig()
  let mapping: Record<string, MushafPage[]> = {}
  try {
    mapping = await $fetch<Record<string, MushafPage[]>>(`${assetsBaseUrl}/quran-pages/surah-page-mapping.json`)
  }
  catch (e) {
    console.error('Sitemap: failed to load surah page mapping', e)
  }

  const sources = [null, ...INDEXED_SOURCE_IDS]
  const lastModified = await Promise.all(sources.map(id => fetchLastModified(event, id)))

  const urls = []
  for (let surah = 1; surah <= 114; surah++) {
    const pages = mapping[surah] ?? []
    sources.forEach((sourceId, i) => {
      const query = sourceId === null ? '' : `?translation=${sourceId}`
      const dates = lastModified[i]?.[surah]
      urls.push({ loc: `/${surah}${query}`, lastmod: sectionLastmod(dates, pages.find(p => p.verseFrom === 1)), priority: 0.8 as const, changefreq: 'weekly' as const })
      for (const page of pages) {
        if (page.verseFrom === 1) continue
        urls.push({ loc: `/${surah}/${page.verseFrom}${query}`, lastmod: sectionLastmod(dates, page), priority: 0.6 as const, changefreq: 'monthly' as const })
      }
    })
  }
  return urls
})
