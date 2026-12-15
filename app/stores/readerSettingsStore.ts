import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { TranslationSource } from '~/types/source'

const DEFAULT_THAI_SCALE = 2
/** Sarabun paragraph size in px for Thai text scales 1-5 */
const THAI_TEXT_PX = [15, 16, 17, 18, 20]

export type ThemePreference = 'system' | 'light' | 'dark'
export const THEME_COOKIE = 'theme'

function toThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system'
}

function clampThaiScale(value: unknown) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.max(1, Math.min(5, n)) : DEFAULT_THAI_SCALE
}

export const useReaderSettingsStore = defineStore('readerSettings', () => {
  const sourceCookie = useCookie<number | undefined>('selected-source-id', {
    default: () => undefined,
    maxAge: 60 * 60 * 24 * 365, // 1 year
  })

  const pageTranslationCookie = useCookie<boolean>('page-translation', {
    default: () => true,
    maxAge: 60 * 60 * 24 * 365, // 1 year
  })

  const thaiScaleCookie = useCookie<number>('thai-text-scale', {
    default: () => DEFAULT_THAI_SCALE,
    maxAge: 60 * 60 * 24 * 365, // 1 year
  })

  const themeCookie = useCookie<string | undefined>(THEME_COOKIE, {
    default: () => undefined,
    maxAge: 60 * 60 * 24 * 365, // 1 year
  })

  const selectedSourceId = ref<number | undefined>(sourceCookie.value)
  const showPageTranslation = ref<boolean>(pageTranslationCookie.value)
  const translationSources = ref<TranslationSource[]>([])
  const thaiTextScale = ref<number>(DEFAULT_THAI_SCALE)
  const themePreference = ref<ThemePreference>('system')
  const thaiTextPx = computed(() => THAI_TEXT_PX[thaiTextScale.value - 1] ?? THAI_TEXT_PX[DEFAULT_THAI_SCALE - 1]!)

  // ISR-cached HTML is shared, so the server and hydration always use the default; the reader's own
  // cookie is applied before first paint by the head scripts in plugins/thai-scale.ts and plugins/theme.ts, and here once hydrated
  if (import.meta.client) {
    onNuxtReady(() => {
      thaiTextScale.value = clampThaiScale(thaiScaleCookie.value)
      themePreference.value = toThemePreference(themeCookie.value ?? readStoredTheme())
    })
  }
  /** The source the Thai translation audio reads from */
  const mukhtasarSourceId = computed(() => translationSources.value.find((s) => s.name.includes('มุคตะศ็อร'))?.id)

  function setTranslationSource(id: number | undefined) {
    selectedSourceId.value = id
    sourceCookie.value = id
  }

  function setThaiTextScale(scale: number) {
    thaiTextScale.value = clampThaiScale(scale)
    thaiScaleCookie.value = thaiTextScale.value
  }

  function readStoredTheme() {
    try { return localStorage.getItem(THEME_COOKIE) } catch { return null }
  }

  function saveTheme(value: ThemePreference) {
    themeCookie.value = value === 'system' ? undefined : value
    try {
      if (value === 'system') localStorage.removeItem(THEME_COOKIE)
      else localStorage.setItem(THEME_COOKIE, value)
    } catch {
      // Private mode can refuse storage; the cookie still holds the choice
    }
  }

  function setThemePreference(value: ThemePreference) {
    themePreference.value = value
    saveTheme(value)
  }

  function setShowPageTranslation(v: boolean) {
    showPageTranslation.value = v
    pageTranslationCookie.value = v
  }

  async function fetchTranslationSources() {
    if (!import.meta.client) return
    if (translationSources.value.length > 0) return
    try {
      const result = await $fetch<{ success: boolean; data: TranslationSource[] }>('/api/translation-sources')
      if (result.success) {
        translationSources.value = result.data
        // A saved source that has since been removed would blank every translation; forget it
        if (selectedSourceId.value !== undefined && !result.data.some(s => s.id === selectedSourceId.value)) {
          setTranslationSource(undefined)
        }
        // Not persisted to the cookie: only an explicit user choice should stick
        if (selectedSourceId.value === undefined && mukhtasarSourceId.value !== undefined) {
          selectedSourceId.value = mukhtasarSourceId.value
        }
      }
    }
    catch (e) {
      console.error('Failed to fetch translation sources:', e)
    }
  }

  return {
    selectedSourceId,
    showPageTranslation,
    translationSources,
    mukhtasarSourceId,
    thaiTextScale,
    thaiTextPx,
    themePreference,
    setThaiTextScale,
    setThemePreference,
    setTranslationSource,
    setShowPageTranslation,
    fetchTranslationSources,
  }
})
