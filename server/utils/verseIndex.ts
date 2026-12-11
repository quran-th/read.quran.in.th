import type { H3Event } from 'h3'
import { VerseMatcher, type VerseIndexData } from './verseMatcher'

const INDEX_PATH = '/data/verse-index.json'

// Building the n-gram maps takes a moment, so each isolate does it once
let matcher: Promise<VerseMatcher> | undefined

async function fetchIndex(event: H3Event): Promise<VerseIndexData> {
  // nuxt dev has no ASSETS binding and Nitro cannot $fetch a public file from itself, so read it from disk
  if (import.meta.dev) {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    return JSON.parse(await readFile(join(process.cwd(), 'public', INDEX_PATH), 'utf8')) as VerseIndexData
  }
  const assets = event.context.cloudflare?.env?.ASSETS as { fetch: typeof fetch } | undefined
  if (!assets) throw new Error('no ASSETS binding')
  const res = await assets.fetch(new Request(new URL(INDEX_PATH, getRequestURL(event))))
  if (!res.ok) throw new Error(`index ${res.status}`)
  return await res.json() as VerseIndexData
}

export function verseMatcher(event: H3Event): Promise<VerseMatcher> {
  matcher ??= fetchIndex(event).then(data => new VerseMatcher(data)).catch((error) => {
    matcher = undefined
    throw error
  })
  return matcher
}
