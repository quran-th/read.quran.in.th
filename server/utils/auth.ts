import type { H3Event } from 'h3'

/**
 * quran-auth (quran.in.th/auth) owns the reader's account: Google and LINE sign-in and the `ql_session` cookie
 * shared across *.quran.in.th. Production reaches it through the AUTH service binding; dev over HTTP
 * at NUXT_AUTH_API_URL.
 */
export function authFetch(event: H3Event, path: string, init: RequestInit = {}) {
  const url = new URL(path, 'https://quran.in.th')
  const binding = import.meta.dev ? undefined : event.context.cloudflare?.env?.AUTH as { fetch: typeof fetch } | undefined
  if (binding) return binding.fetch(new Request(url, init))
  return fetch(`${useRuntimeConfig().authApiUrl}${url.pathname}${url.search}`, init)
}

/** The signed-in reader's account id, asked of quran-auth with the request's own cookie; null when signed out */
export async function authUserId(event: H3Event): Promise<string | null> {
  const cookie = getRequestHeader(event, 'cookie')
  if (!cookie) return null
  let res: Response
  try {
    res = await authFetch(event, '/auth/api/me', { headers: { cookie, accept: 'application/json' } })
  }
  catch (error) {
    throw createError({ statusCode: 502, statusMessage: 'Bad Gateway', cause: error })
  }
  if (!res.ok) throw createError({ statusCode: 502, statusMessage: 'Bad Gateway' })
  const me = await res.json() as { user?: { id?: unknown } | null }
  return typeof me.user?.id === 'string' ? me.user.id : null
}
