import type { Surah } from '~/stores/quranStore'
import { useQuranStore } from '~/stores/quranStore'

/** Server-rendered surah list; fills the store so crawlers and first paint both have it */
export async function useSurahs() {
  const apiFetch = useQuranApiFetch()
  const quranStore = useQuranStore()
  const { data } = await useAsyncData('all-surahs', () =>
    apiFetch<{ success: boolean, data: Surah[] }>('/surahs'),
  {
    // In-app navigation reuses the loaded list; hydration still takes the server payload
    getCachedData: (key, nuxtApp) => nuxtApp.isHydrating
      ? nuxtApp.payload.data[key]
      : quranStore.surahs.length ? { success: true, data: quranStore.surahs } : undefined,
  })
  if (data.value?.success && quranStore.surahs.length === 0) {
    quranStore.surahs = data.value.data
  }
  return storeToRefs(quranStore).surahs
}
