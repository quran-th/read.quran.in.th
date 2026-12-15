import { useRecitationStore } from '~/stores/recitationStore'
import { feature } from '~/composables/useTrack'

/**
 * Applies a new release as soon as it's available: re-checks the service
 * worker when the app returns to the foreground and reloads once the new
 * worker takes control, so users never keep running a stale bundle.
 * The reload waits for recitation to stop so audio isn't cut off, and for the
 * app to leave the screen: an installed app reloading in view shows the system
 * background between pages, a dark flash over a light theme on a dark phone.
 * While it stays on screen, UpdateBar offers the reload and loads links in full.
 */
export default defineNuxtPlugin((nuxtApp) => {
  if (!('serviceWorker' in navigator)) return

  // No controller yet = first install, nothing stale to replace
  const hadController = !!navigator.serviceWorker.controller
  const recitation = useRecitationStore(nuxtApp.$pinia as never)
  let updateReady = false

  function reloadIfUnseen() {
    if (!updateReady || recitation.status !== 'idle' || document.visibilityState !== 'hidden') return
    updateReady = false
    feature('update')
    window.location.reload()
  }

  if (hadController) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      updateReady = true
      reloadIfUnseen()
    })
    watch(() => recitation.status, reloadIfUnseen)
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      reloadIfUnseen()
      return
    }
    navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {})
  })
})
