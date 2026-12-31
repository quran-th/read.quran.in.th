import { useRecitationStore } from '~/stores/recitationStore'

declare global {
  interface Window {
    /** Set by app/inline/missingFiles.js */
    __missingFiles?: {
      scriptFailed: () => boolean
      appStarted: (isReciting: () => boolean) => void
      pageFailed: (path: string, isReciting: boolean) => Promise<void>
      pageOpened: () => void
    }
  }
}

/**
 * Replaces Nuxt's own chunk reload (emitRouteChunkError is 'manual' in nuxt.config.ts), whose limit of one reload
 * per 10 seconds can loop on a slow connection. app/inline/missingFiles.js holds the limit for both.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  const recitation = useRecitationStore(nuxtApp.$pinia as never)
  const isReciting = () => recitation.status !== 'idle'

  const chunkErrors = new Set<unknown>()
  router.beforeEach(() => chunkErrors.clear())
  nuxtApp.hook('app:chunkError', ({ error }) => {
    chunkErrors.add(error)
  })
  router.afterEach((_to, _from, failure) => {
    if (!failure) window.__missingFiles?.pageOpened()
  })
  router.onError((error, to) => {
    if (chunkErrors.has(error)) window.__missingFiles?.pageFailed(to.fullPath, isReciting())
  })

  // Starting the app now would swap the readable page the server sent for a bare "500" until the reload
  nuxtApp.hook('app:beforeMount', () => {
    if (window.__missingFiles?.scriptFailed()) return new Promise<void>(() => {})
  })

  nuxtApp.hook('app:suspense:resolve', () => {
    if (!nuxtApp.payload.error) window.__missingFiles?.appStarted(isReciting)
  })

  // Kept from Nuxt's plugin: once a newer build is out, the next page loads in full
  nuxtApp.hook('app:manifest:update', () => {
    router.beforeResolve(to => reloadNuxtApp({ path: to.fullPath, persistState: true }))
  })
})
