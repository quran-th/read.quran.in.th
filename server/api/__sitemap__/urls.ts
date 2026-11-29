interface MushafPage {
  page: number
  verseFrom: number
  verseTo: number
}

/**
 * Every server-rendered reading section: one URL per Mushaf page of each surah,
 * spelled exactly like the page's own canonical (/2 for a surah's first page,
 * /2/{first ayah} after that), so no sitemap entry points at a non-canonical URL.
 */
export default defineSitemapEventHandler(async () => {
  const { public: { assetsBaseUrl } } = useRuntimeConfig()
  let mapping: Record<string, MushafPage[]> = {}
  try {
    mapping = await $fetch<Record<string, MushafPage[]>>(`${assetsBaseUrl}/quran-pages/surah-page-mapping.json`)
  }
  catch (e) {
    console.error('Sitemap: failed to load surah page mapping', e)
  }

  const urls = []
  for (let surah = 1; surah <= 114; surah++) {
    const pages = mapping[surah] ?? []
    urls.push({ loc: `/${surah}`, priority: 0.8 as const, changefreq: 'weekly' as const })
    for (const page of pages) {
      if (page.verseFrom === 1) continue
      urls.push({ loc: `/${surah}/${page.verseFrom}`, priority: 0.6 as const, changefreq: 'monthly' as const })
    }
  }
  return urls
})
