import type { H3Event } from 'h3'

/** Server-side GET against quran-api: service binding in production, HTTP in dev (the binding stub there can't route) */
export async function quranApiGet<T>(event: H3Event, path: string): Promise<T> {
  const env = event.context.cloudflare?.env as { QURAN_API?: { fetch: (req: Request) => Promise<Response> } } | undefined
  if (!import.meta.dev && env?.QURAN_API) {
    const res = await env.QURAN_API.fetch(new Request(new URL(path, 'https://quran-api.internal')))
    if (!res.ok) throw createError({ statusCode: res.status, statusMessage: `quran-api error: ${res.status}` })
    return res.json() as Promise<T>
  }
  return $fetch<T>(`${useRuntimeConfig().quranApiUrl}${path}`)
}
