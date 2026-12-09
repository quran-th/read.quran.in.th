/**
 * Translation sources that get their own indexable URLs (`?translation={id}`).
 * The default source is served at the plain URL; source 2 is the unreviewed
 * King Fahd text, a near-duplicate of the default, so it stays canonical to the plain URL.
 */
export const INDEXED_SOURCE_IDS: readonly number[] = [4]

export function isIndexedSource(id: number | null | undefined): boolean {
  return id != null && INDEXED_SOURCE_IDS.includes(id)
}
