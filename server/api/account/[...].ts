/**
 * Sign-in state from quran-learn (see server/utils/learn.ts): forwards /api/account/<path> to
 * /learn/api/<path> so the browser only talks to its own origin. The reader's lists are not Learn's;
 * they live in this app's own database (server/api/account/reader).
 */
// Only the session endpoints (and the hand-over to the home-screen app); the rest of Learn's API stays out of reach through this origin
const ALLOWED = /^\/learn\/api\/(me|logout|auth\/handoff\/(approve|claim))$/
// Local quran-learn signs in a test user with DEV_LOGIN; the cookie must land on this origin
const DEV_ONLY = /^\/learn\/api\/auth\/dev$/
const FORWARDED = ['cookie', 'origin', 'content-type', 'accept']

export default defineEventHandler(async (event) => {
  const rest = event.path.replace(/^\/api\/account\//, '')
  const target = new URL(`/learn/api/${rest}`, 'https://quran.in.th')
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
    res = await learnFetch(event, `${target.pathname}${target.search}`, init)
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
