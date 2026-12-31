import handler from 'nitropack/presets/cloudflare/runtime/cloudflare-module'

// Right after a deploy a new file can be missing for a moment. Cloudflare puts the one-year cache rule from
// _headers on that 404 too, and Nitro returns it before any hook or route rule runs, so it is corrected here:
// otherwise the browser keeps the 404 and the page stays broken for that reader
const HASHED_FILES = /^\/(?:_nuxt|_fonts)\//

export default {
  ...handler,
  async fetch(...args: Parameters<typeof handler.fetch>) {
    const response: Response = await handler.fetch(...args)
    if (response.status < 400 || !HASHED_FILES.test(new URL(args[0].url).pathname)) return response
    const uncached = new Response(response.body, response)
    uncached.headers.set('cache-control', 'no-store')
    return uncached
  },
}
