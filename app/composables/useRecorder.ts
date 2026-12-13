import { encodeWav } from '~/utils/wav'

export const RECORDER_MAX_SECONDS = 15
// A search can go from 5 s, but matching is far better from 10 s (about 58% of verses found at 5 s), so the
// screen keeps encouraging the reader toward RECORDER_GOOD_SECONDS
export const RECORDER_MIN_SECONDS = 5
export const RECORDER_GOOD_SECONDS = 10
const TARGET_RATE = 16000
// Long enough for a slow device, short enough that a stuck AudioContext shows an error rather than hanging
const SETUP_TIMEOUT_MS = 8000

export type RecorderError = 'denied' | 'no-mic' | 'unsupported' | 'failed'

// Posts every 2048 frames (~23 times a second at 48 kHz), not every 128-frame render quantum
const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Float32Array(2048)
    this.filled = 0
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (!ch) return true
    let read = 0
    while (read < ch.length) {
      const n = Math.min(ch.length - read, this.buffer.length - this.filled)
      this.buffer.set(ch.subarray(read, read + n), this.filled)
      this.filled += n
      read += n
      if (this.filled === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer])
        this.buffer = new Float32Array(2048)
        this.filled = 0
      }
    }
    return true
  }
}
registerProcessor('verse-tap', Tap)
`

function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

/** Records raw PCM from the mic and returns a 16 kHz mono WAV (MediaRecorder cannot produce one) */
export function useRecorder() {
  const recording = ref(false)
  const starting = ref(false)
  const encoding = ref(false)
  const elapsed = ref(0)
  const level = ref(0)
  const error = ref<RecorderError | null>(null)

  let stream: MediaStream | null = null
  let context: AudioContext | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let node: AudioNode | null = null
  let sink: GainNode | null = null
  let chunks: Float32Array[] = []
  let startedAt = 0
  let timer: ReturnType<typeof setInterval> | undefined
  let inputRate = TARGET_RATE
  let autoStop: (() => void) | null = null
  // Bumped by start() and cancel(); a start() that finds it changed after an await gives up
  let generation = 0

  function onChunk(data: Float32Array) {
    chunks.push(data)
    let sum = 0
    for (let i = 0; i < data.length; i++) sum += data[i]! * data[i]!
    // Loudness in dB: −55 dB reads as nothing, −20 dB as full, so ordinary recitation from a phone speaker
    // (RMS ~0.02–0.08) lands mid-range instead of barely moving
    const db = 20 * Math.log10(Math.sqrt(sum / data.length) || 1e-6)
    level.value = Math.min(1, Math.max(0, (db + 55) / 35))
  }

  function release() {
    clearInterval(timer)
    node?.disconnect()
    source?.disconnect()
    sink?.disconnect()
    stream?.getTracks().forEach(t => t.stop())
    void context?.close().catch(() => null)
    stream = context = source = node = sink = null
    recording.value = false
    level.value = 0
  }

  /**
   * Call straight from the tap handler: the AudioContext is created and resumed before the first await, so
   * it is still inside the user gesture (iOS keeps it suspended otherwise).
   */
  async function start(): Promise<boolean> {
    if (starting.value || recording.value) return false
    const run = ++generation
    error.value = null
    elapsed.value = 0
    chunks = []
    if (!navigator.mediaDevices?.getUserMedia) {
      error.value = 'unsupported'
      return false
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) {
      error.value = 'unsupported'
      return false
    }
    starting.value = true
    const ctx = new Ctx()
    const resumed = ctx.resume()
    let media: MediaStream | null = null
    const abandon = () => {
      media?.getTracks().forEach(t => t.stop())
      void ctx.close().catch(() => null)
      return false
    }
    try {
      try {
        media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
      }
      catch (e) {
        if (run !== generation) return abandon()
        const name = (e as DOMException).name
        error.value = name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-mic' : name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed'
        return abandon()
      }
      if (run !== generation) return abandon()
      try {
        await within(resumed, SETUP_TIMEOUT_MS)
        if (run !== generation) return abandon()
        const mic = ctx.createMediaStreamSource(media)
        // Older WebKit only pulls audio through nodes that reach the destination; silent, so nothing plays
        const gain = ctx.createGain()
        gain.gain.value = 0
        gain.connect(ctx.destination)
        let tap: AudioNode
        if (ctx.audioWorklet) {
          const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
          try {
            await within(ctx.audioWorklet.addModule(url), SETUP_TIMEOUT_MS)
          }
          finally {
            URL.revokeObjectURL(url)
          }
          if (run !== generation) return abandon()
          const worklet = new AudioWorkletNode(ctx, 'verse-tap', { numberOfOutputs: 1 })
          worklet.port.onmessage = e => onChunk(e.data as Float32Array)
          tap = worklet
        }
        else {
          const processor = ctx.createScriptProcessor(4096, 1, 1)
          processor.onaudioprocess = e => onChunk(new Float32Array(e.inputBuffer.getChannelData(0)))
          tap = processor
        }
        mic.connect(tap)
        tap.connect(gain)
        stream = media
        context = ctx
        source = mic
        node = tap
        sink = gain
        inputRate = ctx.sampleRate
      }
      catch {
        if (run !== generation) return abandon()
        error.value = 'failed'
        return abandon()
      }
    }
    finally {
      if (run === generation) starting.value = false
    }
    startedAt = performance.now()
    recording.value = true
    timer = setInterval(() => {
      elapsed.value = (performance.now() - startedAt) / 1000
      if (elapsed.value >= RECORDER_MAX_SECONDS) autoStop?.()
    }, 100)
    return true
  }

  /** Stops, resamples to 16 kHz mono and encodes. Null when nothing was captured. */
  async function stop(): Promise<Blob | null> {
    if (!recording.value) return null
    const captured = chunks
    chunks = []
    release()
    const length = captured.reduce((n, c) => n + c.length, 0)
    if (!length) return null
    const pcm = new Float32Array(length)
    let offset = 0
    for (const c of captured) {
      pcm.set(c, offset)
      offset += c.length
    }
    encoding.value = true
    try {
      const frames = Math.min(Math.ceil(length * TARGET_RATE / inputRate), RECORDER_MAX_SECONDS * TARGET_RATE)
      const offline = new OfflineAudioContext(1, frames, TARGET_RATE)
      const buffer = offline.createBuffer(1, length, inputRate)
      buffer.copyToChannel(pcm, 0)
      const src = offline.createBufferSource()
      src.buffer = buffer
      src.connect(offline.destination)
      src.start()
      const rendered = await offline.startRendering()
      return encodeWav(rendered.getChannelData(0), TARGET_RATE)
    }
    catch {
      error.value = 'failed'
      return null
    }
    finally {
      encoding.value = false
    }
  }

  function cancel() {
    generation++
    starting.value = false
    chunks = []
    release()
  }

  /** The component sets what happens at the 15 s limit (stop and search) */
  function onLimit(fn: () => void) {
    autoStop = fn
  }

  onBeforeUnmount(cancel)

  return { recording, starting, encoding, elapsed, level, error, start, stop, cancel, onLimit }
}
