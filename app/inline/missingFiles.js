// Inlined in <head> by nuxt.config.ts, ahead of the files it watches: the app's own entry file may be the one
// that is missing. Lines starting with // are stripped there. Loop limit: one automatic reload per tab per GAP_MS.
(function () {
  const KEY = 'missing-files-reload'
  const GAP_MS = 10 * 60 * 1000
  const WAITS_MS = [0, 2000, 5000, 8000]
  const failed = new Set()
  let styleFailed = false
  let started = false
  let running = false
  let scriptFailed = false
  let isReciting = () => false
  let target = null

  function reloadUsed() {
    try {
      return Math.abs(Date.now() - Number(sessionStorage.getItem(KEY))) < GAP_MS
    }
    catch {
      return true
    }
  }

  // Without a saved time nothing would stop the next page load from reloading again, so no save means no reload
  function claimReload() {
    if (reloadUsed()) return false
    try {
      sessionStorage.setItem(KEY, String(Date.now()))
      return reloadUsed()
    }
    catch {
      return false
    }
  }

  function go() {
    if (target && target !== location.pathname + location.search) location.assign(target)
    else location.reload()
  }

  // cache: 'reload' also replaces a 404 the browser has kept, which a normal reload could use again
  // With no known file it still makes a request: navigator.onLine stays true on a connection that has dropped
  async function refetch() {
    try {
      const urls = failed.size ? [...failed] : ['/api/version']
      const responses = await Promise.all(urls.map(url => fetch(url, { cache: 'reload' })))
      return responses.every(response => response.ok) ? 'ok' : 'missing'
    }
    catch {
      return 'network'
    }
  }

  function showMessage() {
    if (!document.body) return document.addEventListener('DOMContentLoaded', showMessage, { once: true })
    if (document.getElementById(KEY)) return
    const bar = document.createElement('div')
    bar.id = KEY
    bar.setAttribute('role', 'alert')
    // Inline styles: the stylesheet may be what is missing
    bar.style.cssText = 'position:fixed;left:16px;right:16px;top:calc(72px + env(safe-area-inset-top));z-index:2147483000;max-width:448px;margin:0 auto;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:16px;background:#1e293b;color:#fff;font:500 14px/1.5 "IBM Plex Sans Thai",sans-serif;box-shadow:0 10px 25px rgba(0,0,0,.3)'
    const text = document.createElement('span')
    text.style.flex = '1'
    text.textContent = 'โหลดหน้านี้ไม่ครบ บางปุ่มอาจใช้ไม่ได้'
    const button = document.createElement('button')
    button.type = 'button'
    button.style.cssText = 'flex:none;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:#fff;color:#1e293b;font:600 14px "IBM Plex Sans Thai",sans-serif;cursor:pointer'
    button.textContent = 'โหลดใหม่'
    button.addEventListener('click', async () => {
      button.disabled = true
      if (navigator.onLine && await refetch() !== 'network') return go()
      button.disabled = false
    })
    bar.append(text, button)
    document.body.append(bar)
  }

  async function recoverFirstLoad() {
    if (running) return
    running = true
    let result
    for (const wait of WAITS_MS) {
      if (reloadUsed()) return showMessage()
      await new Promise(resolve => setTimeout(resolve, wait))
      if (!navigator.onLine) {
        running = false
        window.addEventListener('online', recoverFirstLoad, { once: true })
        return
      }
      result = await refetch()
      // The app came up anyway, so the missing script was not needed
      if (started && !styleFailed) return
      if (result === 'ok') break
    }
    if (result === 'network' || isReciting() || !claimReload()) return showMessage()
    go()
  }

  window.addEventListener('error', (event) => {
    const element = event.target
    const isScript = element instanceof HTMLScriptElement
    if (!(isScript || element instanceof HTMLLinkElement)) return
    if (!isScript && !/^(?:stylesheet|modulepreload)$/.test(element.rel)) return
    const url = new URL(isScript ? element.src : element.href, location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/_nuxt/')) return
    failed.add(url.href)
    if (started) return
    if (element.rel === 'stylesheet') styleFailed = true
    else scriptFailed = true
    recoverFirstLoad()
  }, true)

  window.__missingFiles = {
    scriptFailed: () => scriptFailed,
    appStarted(reciting) {
      started = true
      isReciting = reciting
    },
    // The page being opened needs a file that is gone, often because this tab is older than the last deploy.
    // Loading it in full gets the current file names, so there is nothing to wait for
    async pageFailed(path, reciting) {
      if (!started) return recoverFirstLoad()
      target = path
      running = true
      if (!navigator.onLine || reciting || await refetch() === 'network' || !claimReload()) return showMessage()
      go()
    },
    pageOpened() {
      if (!target) return
      target = null
      document.getElementById(KEY)?.remove()
    },
  }
})()
