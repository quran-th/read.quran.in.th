/**
 * quran-learn calls this when a reader's account is deleted (DELETE /account or LINE deauthorize), so their
 * lists in READER_DB go with it. Outside /api so neither proxy reaches it; only callers holding
 * ACCOUNT_HOOK_SECRET (Learn, through its READER service binding) may use it. Idempotent: 204 every time.
 */
interface D1Statement { bind: (...values: unknown[]) => D1Statement }
interface D1 {
  prepare: (sql: string) => D1Statement
  batch: (statements: D1Statement[]) => Promise<unknown>
}

const USER_ID = /^[\w-]{1,100}$/

// Compares digests, so neither the secret's length nor its contents leak through timing
async function sameSecret(given: string, secret: string) {
  const encoder = new TextEncoder()
  const [a, b] = await Promise.all([given, secret].map(s => crypto.subtle.digest('SHA-256', encoder.encode(s))))
  const x = new Uint8Array(a!)
  const y = new Uint8Array(b!)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!
  return diff === 0
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const secret = useRuntimeConfig(event).accountHookSecret
  const given = getRequestHeader(event, 'x-account-hook')
  if (!secret || !given || !(await sameSecret(given, secret))) {
    throw createError({ statusCode: 401, statusMessage: 'unauthorized' })
  }

  const body = await readBody<{ userId?: unknown }>(event).catch(() => null)
  const userId = body?.userId
  if (typeof userId !== 'string' || !USER_ID.test(userId)) {
    throw createError({ statusCode: 400, statusMessage: 'invalid' })
  }

  const db = event.context.cloudflare?.env?.READER_DB as D1 | undefined
  if (!db) throw createError({ statusCode: 503, statusMessage: 'Reader database unavailable' })
  await db.batch(['reader_bookmarks', 'reader_recent', 'reader_memorise'].map(table =>
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?1`).bind(userId)))

  setResponseStatus(event, 204)
  return null
})
