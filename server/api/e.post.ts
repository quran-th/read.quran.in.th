import { ingest } from '../utils/analytics-ingest'

/**
 * Cookieless usage counts into Workers Analytics Engine; validation and the slot layout live in
 * utils/analytics-ingest.ts, the privacy rules in docs/analytics-events.md. The answer is always 204.
 */
export default defineEventHandler(async (event) => {
  const cloudflare = event.context.cloudflare
  // Nitro's Cloudflare handler has already consumed the Workers request's body, so ingest gets a fresh
  // request built from the buffered body, carrying the original `cf` (country) over.
  const body = await readRawBody(event, false)
  const request = new Request(getRequestURL(event), {
    method: 'POST',
    headers: getRequestHeaders(event) as HeadersInit,
    body: body ? new Uint8Array(body) : null,
  })
  const cf = (cloudflare?.request as { cf?: unknown } | undefined)?.cf
  if (cf) Object.defineProperty(request, 'cf', { value: cf })
  await ingest(request, { EVENTS: cloudflare?.env?.EVENTS as Parameters<typeof ingest>[1]['EVENTS'] }, 'read')
  setResponseStatus(event, 204)
  return null
})
