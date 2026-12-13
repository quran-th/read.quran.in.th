import type { H3Event } from 'h3'

/**
 * "Find the verse by listening": a short WAV of recitation in, the verses it matches out. Whisper
 * (Workers AI) transcribes, server/utils/verseMatcher.ts finds the verse. Nothing about the audio, the
 * transcript or the reader is logged or stored; observability is on, so logs carry only a failure kind.
 *
 * Checks run cheapest first: kill switch, signed in, WAV shape, Turnstile, the verse index, then the paid
 * Whisper call.
 */
const MODEL = '@cf/openai/whisper-large-v3-turbo'

// Workers AI over REST, not the AI binding: the binding makes the dev bindings proxy open a remote session,
// which fails on this account and takes every other dev binding down with it
async function whisper(event: H3Event, wav: Uint8Array): Promise<string> {
  const env = (event.context.cloudflare?.env ?? {}) as Record<string, string | undefined>
  const account = env.WORKERS_AI_ACCOUNT_ID || process.env.WORKERS_AI_ACCOUNT_ID
  const token = env.WORKERS_AI_TOKEN || process.env.WORKERS_AI_TOKEN
  if (!account || !token) fail(502, 'ai-not-configured')
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
    method: 'POST',
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ audio: Buffer.from(wav).toString('base64'), language: 'ar' }),
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) fail(502, `whisper-${res.status}`)
  const data = await res.json() as { result?: { text?: string } }
  return data.result?.text ?? ''
}

interface RateLimit { limit: (options: { key: string }) => Promise<{ success: boolean }> }

function fail(statusCode: number, kind: string): never {
  console.error('recognize', kind)
  throw createError({ statusCode, statusMessage: 'Bad Gateway' })
}

export default defineEventHandler(async (event) => {
  const flag = (useRuntimeConfig().public as { verseFinder?: unknown }).verseFinder
  if (flag === false || flag === 'false') throw createError({ statusCode: 503, statusMessage: 'Service Unavailable' })

  const userId = await authUserId(event)
  if (!userId) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

  // Per account on top of the per-IP WAF rule: phones on shared carrier IPs shouldn't share one budget,
  // and one account shouldn't get round the IP rule by switching networks
  const limiter = event.context.cloudflare?.env?.RECOGNIZE_LIMIT as RateLimit | undefined
  if (!limiter) fail(502, 'ratelimit-missing')
  if (!(await limiter.limit({ key: userId })).success) {
    // The binding's window is 60 s (wrangler.jsonc); it does not say how much of it is left
    setResponseHeader(event, 'retry-after', 60)
    throw createError({ statusCode: 429, statusMessage: 'Too Many Requests' })
  }

  const type = (getRequestHeader(event, 'content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  if (!['audio/wav', 'audio/x-wav', 'audio/wave'].includes(type)) {
    throw createError({ statusCode: 415, statusMessage: 'Unsupported Media Type' })
  }
  // Only refuses honest oversize uploads early. It is not a memory guard: Nitro buffers the whole body
  // before the handler runs, so the WAF body-size rule is what keeps large uploads out.
  if (Number(getRequestHeader(event, 'content-length')) > MAX_FILE_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'Payload Too Large' })
  }
  const body = await readRawBody(event, false)
  if (!body) throw createError({ statusCode: 415, statusMessage: 'Unsupported Media Type' })
  const audio = new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
  // Format first, so a small file in the wrong format is a 415 and only real oversize is a 413
  const pcm = audio.length <= MAX_FILE_BYTES ? checkWav(audio) : 'too_long'
  if (pcm === 'too_long') throw createError({ statusCode: 413, statusMessage: 'Payload Too Large' })
  if (pcm === 'unsupported') throw createError({ statusCode: 415, statusMessage: 'Unsupported Media Type' })

  const token = getRequestHeader(event, 'x-turnstile-token')
  const human = token && await verifyTurnstile(token, turnstileSecret(), getRequestHeader(event, 'cf-connecting-ip'), 'recognize')
  if (!human) throw createError({ statusCode: 403, statusMessage: 'Forbidden' })

  // Before Whisper, so a missing index never costs a paid call
  let matcher: VerseMatcher
  try {
    matcher = await verseMatcher(event)
  }
  catch {
    fail(502, 'index-unavailable')
  }

  let transcript: string
  try {
    transcript = await whisper(event, buildWav(pcm))
  }
  catch (error) {
    if ((error as { statusCode?: number }).statusCode) throw error
    fail(502, 'whisper-failed')
  }

  const candidates = findVerses(matcher, transcript)
  setResponseHeader(event, 'cache-control', 'no-store')
  return candidates.length ? { status: 'found', candidates } : { status: 'not_found' }
})
