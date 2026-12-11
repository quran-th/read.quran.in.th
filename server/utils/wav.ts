export const MAX_SECONDS = 15
const SAMPLE_RATE = 16000
const BYTES_PER_SECOND = SAMPLE_RATE * 2
export const MAX_AUDIO_BYTES = MAX_SECONDS * BYTES_PER_SECOND
// Room for the RIFF header plus a few extra chunks (LIST etc.) before data
export const MAX_FILE_BYTES = MAX_AUDIO_BYTES + 44 + 1024

/** The PCM samples of an accepted WAV, or why it was refused */
export type WavCheck = Uint8Array | 'too_long' | 'unsupported'

/** Accepts only 16 kHz mono 16-bit PCM, at most 15 s of samples, and returns just the sample bytes */
export function checkWav(bytes: Uint8Array): WavCheck {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return 'unsupported'

  let fmt: boolean | undefined
  let at = 12
  while (at + 8 <= bytes.length) {
    const id = tag(at)
    const size = view.getUint32(at + 4, true)
    const body = at + 8
    if (id === 'fmt ') {
      // A second fmt chunk could describe the data differently from the one checked here
      if (fmt !== undefined || size < 16 || body + 16 > bytes.length) return 'unsupported'
      fmt = view.getUint16(body, true) === 1
        && view.getUint16(body + 2, true) === 1
        && view.getUint32(body + 4, true) === SAMPLE_RATE
        && view.getUint32(body + 8, true) === BYTES_PER_SECOND
        && view.getUint16(body + 12, true) === 2
        && view.getUint16(body + 14, true) === 16
    }
    else if (id === 'data') {
      if (!fmt) return 'unsupported'
      // A streamed WAV may declare a bogus size; what is actually there is what gets transcribed
      const length = Math.min(size, bytes.length - body)
      if (length > MAX_AUDIO_BYTES) return 'too_long'
      return bytes.subarray(body, body + length - (length % 2))
    }
    at = body + size + (size % 2)
  }
  return 'unsupported'
}

/** A fresh 44-byte header around checked samples, so nothing else from the client's file is passed on */
export function buildWav(pcm: Uint8Array): Uint8Array {
  const out = new Uint8Array(44 + pcm.length)
  const view = new DataView(out.buffer)
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) out[at + i] = value.charCodeAt(i)
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + pcm.length, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, BYTES_PER_SECOND, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, pcm.length, true)
  out.set(pcm, 44)
  return out
}
