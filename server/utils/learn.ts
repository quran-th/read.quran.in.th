import type { H3Event } from 'h3'

/**
 * quran-learn (quran.in.th/learn) owns the reader's account: LINE sign-in and the `ql_session` cookie
 * shared across *.quran.in.th. Production reaches it through the LEARN service binding; dev over HTTP
 * at NUXT_LEARN_API_URL.
 */
export function learnFetch(event: H3Event, path: string, init: RequestInit = {}) {
  const url = new URL(path, 'https://quran.in.th')
  const binding = import.meta.dev ? undefined : event.context.cloudflare?.env?.LEARN as { fetch: typeof fetch } | undefined
  if (binding) return binding.fetch(new Request(url, init))
  return fetch(`${useRuntimeConfig().learnApiUrl}${url.pathname}${url.search}`, init)
}

/** The signed-in reader's account id, asked of quran-learn with the request's own cookie; null when signed out */
export async function learnUserId(event: H3Event): Promise<string | null> {
  const cookie = getRequestHeader(event, 'cookie')
  if (!cookie) return null
  let res: Response
  try {
    res = await learnFetch(event, '/learn/api/me', { headers: { cookie, accept: 'application/json' } })
  }
  catch (error) {
    throw createError({ statusCode: 502, statusMessage: 'Bad Gateway', cause: error })
  }
  if (!res.ok) throw createError({ statusCode: 502, statusMessage: 'Bad Gateway' })
  const me = await res.json() as { user?: { id?: unknown } | null }
  return typeof me.user?.id === 'string' ? me.user.id : null
}
