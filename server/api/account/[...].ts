/**
 * Sign-in state from quran-auth (see server/utils/auth.ts): forwards /api/account/<path> to
 * /auth/api/<path> so the browser only talks to its own origin. The reader's lists are not quran-auth's;
 * they live in this app's own database (server/api/account/reader).
 */
// Only the account endpoints (and the hand-over to the home-screen app); the rest of quran-auth's API stays out of reach through this origin
const ALLOWED = /^\/auth\/api\/(me|logout|link|delete|line\/delete|handoff\/(approve|claim))$/
// Local quran-auth signs in a test user with DEV_LOGIN; the cookie must land on this origin
const DEV_ONLY = /^\/auth\/api\/dev$/
const FORWARDED = ['cookie', 'origin', 'content-type', 'accept']

export default defineEventHandler(async (event) => {
  const rest = event.path.replace(/^\/api\/account\//, '')
  const target = new URL(`/auth/api/${rest}`, 'https://quran.in.th')
  const allowed = ALLOWED.test(target.pathname) || (import.meta.dev && DEV_ONLY.test(target.pathname))
  if (!allowed || /%2[ef]/i.test(rest)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const incoming = getRequestHeaders(event)
  const headers = new Headers()
  for (const name of FORWARDED) {
    const value = incoming[name]
    if (value) headers.set(name, value)
  }
  const hasBody = !['GET', 'HEAD'].includes(event.method)
  const init: RequestInit = {
    method: event.method,
    headers,
    body: hasBody ? (await readRawBody(event, false)) as BodyInit | undefined : undefined,
    redirect: 'manual',
  }

  let res: Response
  try {
    res = await authFetch(event, `${target.pathname}${target.search}`, init)
  }
  catch (error) {
    throw createError({ statusCode: 502, statusMessage: 'Bad Gateway', cause: error })
  }

  setResponseStatus(event, res.status)
  setResponseHeader(event, 'cache-control', 'no-store')
  const type = res.headers.get('content-type')
  if (type) setResponseHeader(event, 'content-type', type)
  for (const cookie of res.headers.getSetCookie()) appendResponseHeader(event, 'set-cookie', cookie)
  return await res.text()
})
