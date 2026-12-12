/**
 * The signed-in reader's lists (bookmarks, recently read, memorise), kept in this app's own D1 database
 * (READER_DB, migrations/). quran-auth only answers who is asking (server/utils/auth.ts); the lists and
 * their shape belong to the reader. Shapes are app/stores/libraryStore.ts's.
 *
 *   GET    /library              → { bookmarks, recent, memorise }
 *   POST   /library/merge        union by key, newest `at` wins; returns the merged library
 *   POST   /changes              { ops: [{ method, path, body? }] } — the device's queued changes in one
 *                                 write (the client batches them; see libraryStore), each op as below
 *   PUT    /bookmarks/:key       · DELETE /bookmarks/:key
 *   PUT    /recent/:key          · DELETE /recent (all)
 *   PUT    /memorise/:page       · DELETE /memorise/:page
 */
import type { H3Event } from 'h3'

interface D1Result<T> { results: T[] }
interface D1Statement {
  bind: (...values: unknown[]) => D1Statement
  all: <T>() => Promise<D1Result<T>>
  run: () => Promise<unknown>
}
interface D1 {
  prepare: (sql: string) => D1Statement
  batch: (statements: D1Statement[]) => Promise<unknown>
}

const PAGES = 604
const RECENT_LIMIT = 20
const BOOKMARK_LIMIT = 1000
const ITEM_BYTES = 4096
const BODY_BYTES = 512 * 1024
const NOTE_MAX = 140
const ICONS = new Set(['heart', 'star', 'sun', 'leaf', 'drop', 'flame', 'bulb', 'warning'])
const COLORS = new Set(['sage', 'teal', 'slate', 'indigo', 'plum', 'rose', 'red', 'clay', 'ochre', 'olive'])
const BOOKMARK_KEY = /^(?:[ab]:\d{1,3}:\d{1,3}|p:\d{1,3})$/
const RECENT_KEY = /^(?:s|p):\d{1,3}$/

type Item = Record<string, unknown>
const isObj = (v: unknown): v is Item => !!v && typeof v === 'object' && !Array.isArray(v)
const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const opt = (v: unknown, ok: (v: unknown) => boolean) => v === undefined || ok(v)
const time = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1e14
const mode = (v: unknown) => v === 'mushaf' || v === 'book'
const small = (item: Item) => JSON.stringify(item).length <= ITEM_BYTES

// Each check rebuilds the item from known fields only, so nothing unexpected is stored
function bookmark(v: unknown): Item | null {
  if (!isObj(v) || typeof v.key !== 'string' || !BOOKMARK_KEY.test(v.key)) return null
  if ((v.kind !== 'ayah' && v.kind !== 'page') || !int(v.page, 1, PAGES) || !time(v.at)) return null
  if (!opt(v.mode, mode) || !opt(v.surah, x => int(x, 1, 114)) || !opt(v.ayah, x => int(x, 1, 286))) return null
  if (!opt(v.icon, x => ICONS.has(x as string)) || !opt(v.color, x => COLORS.has(x as string))) return null
  if (!opt(v.pinned, x => x === true)) return null
  if (!opt(v.note, x => typeof x === 'string' && [...x].length <= NOTE_MAX)) return null
  const { key, kind, surah, ayah, pinned, page, mode: m, icon, color, note, at } = v
  const item = { key, kind, surah, ayah, pinned, page, mode: m, icon, color, note: note || undefined, at }
  return small(item) ? item : null
}

function recent(v: unknown): Item | null {
  if (!isObj(v) || typeof v.key !== 'string' || !RECENT_KEY.test(v.key)) return null
  if ((v.kind !== 'surah' && v.kind !== 'page') || !time(v.at)) return null
  if (typeof v.path !== 'string' || !v.path.startsWith('/') || v.path.length > 300) return null
  if (!opt(v.mode, mode) || !opt(v.surah, x => int(x, 1, 114)) || !opt(v.ayah, x => int(x, 1, 286)) || !opt(v.page, x => int(x, 1, PAGES))) return null
  if (v.query !== undefined) {
    if (!isObj(v.query)) return null
    const entries = Object.entries(v.query)
    if (entries.length > 10 || !entries.every(([k, x]) => k.length <= 40 && typeof x === 'string' && x.length <= 200)) return null
  }
  const { key, kind, surah, ayah, page, mode: m, path, query, at } = v
  const item = { key, kind, surah, ayah, page, mode: m, path, query, at }
  return small(item) ? item : null
}

function memorise(v: unknown): Item | null {
  if (!isObj(v) || !int(v.page, 1, PAGES) || !time(v.at) || !opt(v.doneAt, time)) return null
  const { page, at, doneAt } = v
  return { page, at, doneAt }
}

const parseRows = (rows: { data: string }[]) => rows.map(r => JSON.parse(r.data) as Item)

async function library(db: D1, user: string) {
  const [bookmarks, recentRows, memoriseRows] = await Promise.all([
    db.prepare('SELECT data FROM reader_bookmarks WHERE user_id = ?1 ORDER BY at DESC').bind(user).all<{ data: string }>(),
    db.prepare('SELECT data FROM reader_recent WHERE user_id = ?1 ORDER BY at DESC LIMIT ?2').bind(user, RECENT_LIMIT).all<{ data: string }>(),
    db.prepare('SELECT data FROM reader_memorise WHERE user_id = ?1 ORDER BY at DESC').bind(user).all<{ data: string }>(),
  ])
  return { bookmarks: parseRows(bookmarks.results), recent: parseRows(recentRows.results), memorise: parseRows(memoriseRows.results) }
}

// Newest `at` wins; for memorise a tie goes to the copy that records the page as done
const putBookmark = (db: D1, user: string, b: Item) => db
  .prepare(`INSERT INTO reader_bookmarks (user_id, key, data, at) VALUES (?1, ?2, ?3, ?4)
    ON CONFLICT (user_id, key) DO UPDATE SET data = excluded.data, at = excluded.at WHERE excluded.at >= reader_bookmarks.at`)
  .bind(user, b.key, JSON.stringify(b), b.at)
const putRecent = (db: D1, user: string, r: Item) => db
  .prepare(`INSERT INTO reader_recent (user_id, key, data, at) VALUES (?1, ?2, ?3, ?4)
    ON CONFLICT (user_id, key) DO UPDATE SET data = excluded.data, at = excluded.at WHERE excluded.at >= reader_recent.at`)
  .bind(user, r.key, JSON.stringify(r), r.at)
const putMemorise = (db: D1, user: string, m: Item) => db
  .prepare(`INSERT INTO reader_memorise (user_id, page, data, at) VALUES (?1, ?2, ?3, ?4)
    ON CONFLICT (user_id, page) DO UPDATE SET data = excluded.data, at = excluded.at
    WHERE excluded.at > reader_memorise.at
      OR (excluded.at = reader_memorise.at AND json_extract(excluded.data, '$.doneAt') IS NOT NULL)`)
  .bind(user, m.page, JSON.stringify(m), m.at)
// Recently read keeps only the newest few
const trimRecent = (db: D1, user: string) => db
  .prepare(`DELETE FROM reader_recent WHERE user_id = ?1 AND key NOT IN (
    SELECT key FROM reader_recent WHERE user_id = ?1 ORDER BY at DESC LIMIT ?2)`)
  .bind(user, RECENT_LIMIT)

async function readJson(event: H3Event) {
  const raw = await readRawBody(event, 'utf8')
  if (!raw || raw.length > BODY_BYTES) throw createError({ statusCode: 400, statusMessage: 'invalid' })
  try {
    return JSON.parse(raw) as unknown
  }
  catch {
    throw createError({ statusCode: 400, statusMessage: 'invalid' })
  }
}

function invalid(): never {
  throw createError({ statusCode: 400, statusMessage: 'invalid' })
}

const MAX_OPS = 500

/** One queued change as D1 statements; null when it is malformed (skipped, so one bad op can't block the rest) */
function statementsFor(db: D1, user: string, op: unknown): D1Statement[] | null {
  if (!isObj(op) || typeof op.path !== 'string') return null
  const [list, raw, extra] = op.path.split('/').filter(Boolean).slice(1)
  if (op.path.split('/').filter(Boolean)[0] !== 'reader' || extra !== undefined) return null
  let id: string | undefined
  try {
    id = raw === undefined ? undefined : decodeURIComponent(raw)
  }
  catch {
    return null
  }
  if (list === 'bookmarks' && id && op.method === 'PUT') {
    const item = bookmark(op.body)
    return item && item.key === id ? [putBookmark(db, user, item)] : null
  }
  if (list === 'bookmarks' && id && op.method === 'DELETE') {
    return [db.prepare('DELETE FROM reader_bookmarks WHERE user_id = ?1 AND key = ?2').bind(user, id)]
  }
  if (list === 'recent' && id && op.method === 'PUT') {
    const item = recent(op.body)
    return item && item.key === id ? [putRecent(db, user, item)] : null
  }
  if (list === 'recent' && !id && op.method === 'DELETE') {
    return [db.prepare('DELETE FROM reader_recent WHERE user_id = ?1').bind(user)]
  }
  if (list === 'memorise' && id && op.method === 'PUT') {
    const item = memorise(op.body)
    return item && String(item.page) === id ? [putMemorise(db, user, item)] : null
  }
  if (list === 'memorise' && id && op.method === 'DELETE') {
    return [db.prepare('DELETE FROM reader_memorise WHERE user_id = ?1 AND page = ?2').bind(user, Number(id))]
  }
  return null
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const method = event.method
  // Writes only from this app's own pages
  if (method !== 'GET' && getRequestHeader(event, 'origin') !== getRequestURL(event).origin) {
    throw createError({ statusCode: 403, statusMessage: 'bad_origin' })
  }

  const db = event.context.cloudflare?.env?.READER_DB as D1 | undefined
  if (!db) throw createError({ statusCode: 503, statusMessage: 'Reader database unavailable' })
  const user = await authUserId(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'unauthorized' })

  const parts = (getRouterParam(event, '_') ?? '').split('/').filter(Boolean).map(decodeURIComponent)
  const [list, id] = parts
  if (parts.length > 2) throw createError({ statusCode: 404, statusMessage: 'Not Found' })

  if (list === 'library' && !id && method === 'GET') return library(db, user)

  if (list === 'library' && id === 'merge' && method === 'POST') {
    const body = await readJson(event)
    if (!isObj(body) || !Array.isArray(body.bookmarks) || !Array.isArray(body.recent) || !Array.isArray(body.memorise)) invalid()
    if (body.bookmarks.length > BOOKMARK_LIMIT || body.memorise.length > PAGES) invalid()
    // Anything malformed is left out rather than failing the whole merge
    const statements = [
      ...body.bookmarks.map(bookmark).filter((b): b is Item => !!b).map(b => putBookmark(db, user, b)),
      ...body.recent.slice(0, RECENT_LIMIT).map(recent).filter((r): r is Item => !!r).map(r => putRecent(db, user, r)),
      ...body.memorise.map(memorise).filter((m): m is Item => !!m).map(m => putMemorise(db, user, m)),
      trimRecent(db, user),
    ]
    await db.batch(statements)
    return library(db, user)
  }

  if (list === 'changes' && !id && method === 'POST') {
    const body = await readJson(event)
    if (!isObj(body) || !Array.isArray(body.ops) || body.ops.length > MAX_OPS) invalid()
    const results = body.ops.map(op => statementsFor(db, user, op))
    const statements = results.flatMap(r => r ?? [])
    if (statements.length) await db.batch([...statements, trimRecent(db, user)])
    return { ok: true, skipped: results.filter(r => !r).length }
  }

  if (list === 'bookmarks' && id && method === 'PUT') {
    const item = bookmark(await readJson(event))
    if (!item || item.key !== id) invalid()
    await putBookmark(db, user, item).run()
    return { ok: true }
  }
  if (list === 'bookmarks' && id && method === 'DELETE') {
    await db.prepare('DELETE FROM reader_bookmarks WHERE user_id = ?1 AND key = ?2').bind(user, id).run()
    return { ok: true }
  }

  if (list === 'recent' && id && method === 'PUT') {
    const item = recent(await readJson(event))
    if (!item || item.key !== id) invalid()
    await db.batch([putRecent(db, user, item), trimRecent(db, user)])
    return { ok: true }
  }
  if (list === 'recent' && !id && method === 'DELETE') {
    await db.prepare('DELETE FROM reader_recent WHERE user_id = ?1').bind(user).run()
    return { ok: true }
  }

  if (list === 'memorise' && id && method === 'PUT') {
    const item = memorise(await readJson(event))
    if (!item || String(item.page) !== id) invalid()
    await putMemorise(db, user, item).run()
    return { ok: true }
  }
  if (list === 'memorise' && id && method === 'DELETE') {
    await db.prepare('DELETE FROM reader_memorise WHERE user_id = ?1 AND page = ?2').bind(user, Number(id)).run()
    return { ok: true }
  }

  throw createError({ statusCode: 404, statusMessage: 'Not Found' })
})
