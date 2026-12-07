/**
 * Catch-all proxy for the quran-api backend.
 *
 * Production: Uses Cloudflare Service Binding (QURAN_API) — zero-latency,
 * no HTTP overhead, no env var required.
 *
 * Dev: Falls back to HTTP proxy via NUXT_QURAN_API_URL (default: http://localhost:8787)
 */
export default defineEventHandler(async (event) => {
  const path = event.path.replace(/^\/api/, '')

  // Production: Cloudflare Service Binding
  // Guarded by import.meta.dev because nitro-cloudflare-dev exposes a stub
  // QURAN_API Fetcher in dev that can't actually route to the local worker.
  if (!import.meta.dev) {
    const env = event.context.cloudflare?.env

    if (env?.QURAN_API) {
      const hasBody = !['GET', 'HEAD'].includes(event.method)
      const headers = getRequestHeaders(event)
      // The account session cookie is for quran-learn only (server/api/account); quran-api never sees it
      const filteredHeaders: Record<string, string> = Object.fromEntries(
        Object.entries(headers).filter(([k, v]) => v !== undefined && k !== 'cookie')
      ) as Record<string, string>
      const res: Response = await env.QURAN_API.fetch(
        new Request(new URL(path, 'https://quran-api.internal'), {
          method: event.method,
          headers: filteredHeaders,
          body: hasBody ? await readRawBody(event) : undefined,
        })
      )
      const out = new Response(res.body, res)
      out.headers.delete('set-cookie')
      return out
    }
  }

  // Dev: HTTP proxy to local quran-api
  const config = useRuntimeConfig()
  delete event.node.req.headers.cookie
  return proxyRequest(event, `${config.quranApiUrl}${path}`, {
    onResponse: e => e.node.res.removeHeader('set-cookie'),
  })
})
