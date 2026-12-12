import type { H3Event } from 'h3'
import { isIndexedSource } from '../../shared/utils/seo'

interface ApiResponse<T> {
  success: boolean
  data: T
}

interface Footnote {
  number: number
  text: string
}

interface SurahVerse {
  verseNumber: number
  content: string
  translation: string
  footnotes: Footnote[]
}

interface SurahData {
  id: number
  name_simple: string
  name_arabic: string
  name_thai: string
  name_meaning_thai: string
  revelation_place: string
  verses_count: number
  sourceId: number
  verses: SurahVerse[]
}

interface TranslationSource {
  id: number
  name: string
  is_default: number
}

// The API allows 100 per page but answers 500 for some 100-verse windows of footnoted surahs (e.g. 2:1-100)
const PAGE_SIZE = 50
// The site-config context is not populated yet when middleware runs
const SITE_URL = 'https://read.quran.in.th'
const DATASET_URL = 'https://github.com/quran-th/quran-database'

/**
 * Markdown twins of the reader pages for agents: /2.md (whole surah) and /2/255.md (one ayah),
 * both honouring ?translation={id}. Served from separate URLs because the HTML routes are ISR-cached by path.
 */
const MARKDOWN_PATH = /^\/([1-9]\d{0,2})(?:\/([1-9]\d{0,2}))?\.md$/

function plainError(event: H3Event, status: number, message: string) {
  setResponseStatus(event, status)
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'x-robots-tag', 'noindex')
  return message
}

function withMarkers(text: string) {
  return text.replace(/\(\*(\d+)\*\)/g, '[$1]')
}

export default defineEventHandler(async (event) => {
  const [pathname = ''] = event.path.split('?')
  const match = pathname.match(MARKDOWN_PATH)
  if (!match) return

  const surah = Number(match[1])
  const ayah = match[2] ? Number(match[2]) : null
  if (surah > 114) return plainError(event, 404, 'Surah not found')

  try {
    const sources = (await quranApiGet<ApiResponse<TranslationSource[]>>(event, '/translation-sources')).data
    const requested = Number(getQuery(event).translation)
    const source = sources.find((s) => s.id === requested) ?? sources.find((s) => s.is_default === 1) ?? sources[0]
    if (!source) return plainError(event, 503, 'Translation sources unavailable')

    // The first page also tells us how many ayahs the surah has
    const first = (await quranApiGet<ApiResponse<SurahData>>(
      event,
      `/surahs/${surah}?sourceId=${source.id}&offset=${ayah ? ayah - 1 : 0}&limit=${ayah ? 1 : PAGE_SIZE}`,
    )).data
    if (ayah !== null && ayah > first.verses_count) return plainError(event, 404, 'Ayah not found')

    const verses = [...first.verses]
    if (!ayah) {
      const rest = await Promise.all(
        Array.from({ length: Math.ceil(first.verses_count / PAGE_SIZE) - 1 }, (_, i) =>
          quranApiGet<ApiResponse<SurahData>>(event, `/surahs/${surah}?sourceId=${source.id}&offset=${(i + 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`)),
      )
      verses.push(...rest.flatMap((r) => r.data.verses))
    }
    const meta = first

        const site = SITE_URL
    const query = isIndexedSource(source.id) ? `?translation=${source.id}` : ''
    const htmlUrl = `${site}/${surah}${ayah ? `/${ayah}` : ''}${query}`

    const out = [
      `# ${surah}. ${meta.name_simple} — ซูเราะห์${meta.name_thai} (${meta.name_meaning_thai}) — ${meta.name_arabic}`,
      '',
      `${meta.revelation_place === 'makkiyah' ? 'Makki (มักกียะฮ์)' : 'Madani (มะดะนียะฮ์)'} · ${meta.verses_count} ayahs · Thai translation: ${source.name}`,
      '',
      `HTML: <${htmlUrl}>`,
      '',
    ]
    for (const verse of verses) {
      out.push(
        `## ${surah}:${verse.verseNumber}`,
        '',
        verse.content,
        '',
        withMarkers(verse.translation),
        '',
      )
      if (verse.footnotes.length) {
        out.push(...verse.footnotes.map((f) => `- [${f.number}] ${f.text}`), '')
      }
      if (!ayah) out.push(`HTML: <${site}/${surah}/${verse.verseNumber}${query}>`, '')
    }
    out.push(
      '---',
      '',
      // One ayah is cited by its reading page in this translation, so a reader can follow the link; a surah by the site.
      ayah
        ? `Cite as: Open Thai Quran Project, ${source.name}, ${surah}:${ayah}, ${site}/${surah}/${ayah}${source.is_default === 1 ? '' : `?translation=${source.id}`}`
        : `Cite as: Open Thai Quran Project, ${source.name}, ${surah}:1-${meta.verses_count}, ${site}.`,
      `Thai translation data (MIT-licensed repository, a release per change): ${DATASET_URL}`,
      'The translations are the publishers\' own work; the Thai text is human-reviewed, with no AI-generated wording.',
      `More: ${site}/llms.txt`,
      '',
    )

    setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
    setHeader(event, 'cache-control', 'public, max-age=3600')
    setHeader(event, 'link', `<${htmlUrl}>; rel="canonical"`)
    setHeader(event, 'x-robots-tag', 'noindex')
    return out.join('\n')
  }
  catch (e) {
    console.error('markdown: failed to load', e)
    return plainError(event, 503, 'Service unavailable')
  }
})
