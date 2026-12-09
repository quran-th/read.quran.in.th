import { ingest } from '../utils/analytics-ingest'

/**
 * Cookieless usage counts into Workers Analytics Engine; validation and the slot layout live in
 * utils/analytics-ingest.ts, the privacy rules in docs/analytics-events.md. The answer is always 204.
 */
export default defineEventHandler(async (event) => {
  const cloudflare = event.context.cloudflare
  // The Workers request carries `cf` (country); the h3 copy does not.
  const request = (cloudflare?.request as Request | undefined) ?? toWebRequest(event)
  await ingest(request, { EVENTS: cloudflare?.env?.EVENTS as Parameters<typeof ingest>[1]['EVENTS'] }, 'read')
  setResponseStatus(event, 204)
  return null
})
