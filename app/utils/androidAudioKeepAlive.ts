/** Chrome only gives media longer than 5 s a lasting media session. */
const SILENCE_SECONDS = 10
const SAMPLE_RATE = 8000

function silentWavUrl(): string {
  const samples = SILENCE_SECONDS * SAMPLE_RATE
  const view = new DataView(new ArrayBuffer(44 + samples))
  const text = (offset: number, s: string) => [...s].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, samples, true)
  // 8-bit PCM is unsigned: silence is the midpoint
  new Uint8Array(view.buffer, 44).fill(128)
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }))
}

/**
 * Loops silence while a recitation is meant to be playing, on Android only.
 *
 * The moment no element is playing (switching between the Arabic and a Thai clip, the pause
 * between ayahs, the next surah loading), Chrome ends its media session and with it the
 * foreground service. Android refuses to start that service again from a locked screen, then
 * mutes the page, cuts its network and freezes it. This element keeps the session open.
 * Other systems are left alone: iOS decides by which element is sounding.
 */
export function createAndroidAudioKeepAlive() {
  // Android tablets often ask for desktop sites and then call themselves Linux
  const { userAgent, maxTouchPoints } = navigator
  if (!/Android/i.test(userAgent) && !(/Linux/i.test(userAgent) && maxTouchPoints > 0)) return null
  let el: HTMLAudioElement | null = null
  let wanted = false
  return (on: boolean) => {
    wanted = on
    if (!on) {
      el?.pause()
      return
    }
    if (!el) {
      el = new Audio(silentWavUrl())
      el.loop = true
      // Chrome restarts everything it interrupted (a call, another app) by itself
      el.addEventListener('playing', () => {
        if (!wanted) el?.pause()
      })
    }
    if (el.paused) el.play().catch(() => {})
  }
}
