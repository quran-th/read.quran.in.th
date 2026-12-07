// Remembers where the reader is, so the quran.in.th home page can offer "continue reading" or
// "continue listening". Saved in a cookie shared across *.quran.in.th:
// - reading: the reading route as is (its URL already follows the visible ayah or Mushaf page);
// - listening: the ayah the recitation has reached, as /{surah}/{ayah}?play, which resumes playback;
//   when playback pauses or stops, the same ayah without ?play.
import type { LocationQuery } from 'vue-router'
import { useRecitationStore } from '~/stores/recitationStore'
import { useLibraryStore } from '~/stores/libraryStore'

const COOKIE = 'last_read'
const READING_ROUTE = /^\/(\d{1,3}(\/\d{1,3})?|page\/\d{1,3})$/

export default defineNuxtPlugin(() => {
  const router = useRouter()
  const recitation = useRecitationStore()
  const shared = location.hostname === 'quran.in.th' || location.hostname.endsWith('.quran.in.th')
  const attributes = `; Path=/; Max-Age=31536000; SameSite=Lax${shared ? '; Domain=.quran.in.th' : ''}${location.protocol === 'https:' ? '; Secure' : ''}`
  const save = (route: string) => {
    document.cookie = `${COOKIE}=${encodeURIComponent(route)}${attributes}`
  }
  const library = useLibraryStore()
  // The lists are read only once the page has hydrated; entries recorded before that are kept
  onNuxtReady(() => library.markReady())

  // Recently read: the reading as a link back, without ?play so opening it doesn't start audio
  const remember = (path: string, query: LocationQuery = {}) => {
    const page = /^\/page\/(\d+)$/.exec(path)
    if (page) {
      const book = query.mode === 'book'
      const ayah = book && typeof query.ayah === 'string' ? query.ayah : undefined
      library.recordRecent({
        key: `p:${page[1]}`,
        kind: 'page',
        page: Number(page[1]),
        mode: book ? 'book' : 'mushaf',
        path,
        query: book ? { mode: 'book', ...(ayah ? { ayah } : {}) } : undefined,
      })
      return
    }
    const [surah, ayah] = path.slice(1).split('/').map(Number)
    if (!surah) return
    library.recordRecent({ key: `s:${surah}`, kind: 'surah', surah, ayah, path })
  }
  const listening = () => recitation.status === 'playing' || recitation.status === 'loading'

  router.afterEach((to) => {
    if (!READING_ROUTE.test(to.path)) return
    remember(to.path, to.query)
    if (!listening()) save(to.fullPath)
  })

  // Stopping clears the active ayah, so keep the last one to save it without ?play.
  let lastKey: string | null = null
  watch(
    () => [recitation.activeVerseKey, recitation.status] as const,
    ([key, status]) => {
      if (key) lastKey = key
      const [surah, ayah] = lastKey?.split(':') ?? []
      if (!surah || !ayah || status === 'loading') return
      save(`/${surah}/${ayah}${status === 'playing' ? '?play' : ''}`)
      // The Mushaf follows the recitation through its own URL, which records the page instead
      if (!router.currentRoute.value.path.startsWith('/page/')) remember(`/${surah}/${ayah}`)
    },
  )
})
