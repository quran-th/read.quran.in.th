import { juzPath } from './juz'

export type ParsedLocation = { surah: number, ayah?: number } | { page: number } | { juz: number } | null

const VERSE_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
]

export const PAGE_COUNT = 604
export const JUZ_COUNT = 30

export function versesInSurah(surah: number): number | undefined {
  return VERSE_COUNTS[surah - 1]
}

/** Thai (๐-๙) and Arabic-Indic (٠-٩, ۰-۹) digits to ASCII */
export function toAsciiDigits(input: string): string {
  return input.replace(/[๐-๙٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0)
    if (code >= 0x0E50) return String(code - 0x0E50)
    if (code >= 0x06F0) return String(code - 0x06F0)
    return String(code - 0x0660)
  })
}

/** Reads "2:255", "2 255", "หน้า 50", "ญุซ 30" and the like; null when it isn't a valid place in the Quran */
export function parseLocation(query: string): ParsedLocation {
  const q = toAsciiDigits(query).trim().replace(/[：؛]/g, ':')

  const ayah = /^(\d{1,3})\s*(?:[:.\-/]|\s)\s*(\d{1,3})?$/.exec(q)
  if (ayah) {
    const surah = Number(ayah[1])
    const count = versesInSurah(surah)
    if (!count) return null
    if (ayah[2] === undefined) return { surah }
    const n = Number(ayah[2])
    return n >= 1 && n <= count ? { surah, ayah: n } : null
  }

  const page = /^(?:หน้า|page|p|ص)\s*(\d{1,3})$/i.exec(q)
  if (page) {
    const n = Number(page[1])
    return n >= 1 && n <= PAGE_COUNT ? { page: n } : null
  }

  const juz = /^(?:ญุซอ์|ญุซ|ญุส|juz|j|جزء)\s*(\d{1,2})$/i.exec(q)
  if (juz) {
    const n = Number(juz[1])
    return n >= 1 && n <= JUZ_COUNT ? { juz: n } : null
  }

  return null
}

/** Route path for a parsed place */
export function locationPath(loc: NonNullable<ParsedLocation>): string {
  if ('page' in loc) return `/page/${loc.page}`
  if ('juz' in loc) return juzPath(loc.juz)
  return loc.ayah && loc.ayah > 1 ? `/${loc.surah}/${loc.ayah}` : `/${loc.surah}`
}
