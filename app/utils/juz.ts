// First page of each juz in the 604-page Madani Mushaf (King Fahd print)
const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282,
  302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
]

const ORDINALS = [
  'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر',
  'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
  'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون',
  'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون',
]

/** The juz a page belongs to: the one in force where the page begins, as the printed header shows */
export function juzOfPage(page: number): number {
  let juz = 1
  for (let i = 0; i < JUZ_START_PAGES.length; i++) {
    if (JUZ_START_PAGES[i]! <= page) juz = i + 1
  }
  return juz
}

/** The Mushaf page a juz starts on */
export function juzStartPage(juz: number): number {
  return JUZ_START_PAGES[juz - 1] ?? 1
}

/** "الجزء الثالث عشر", as printed at the top of the page */
export function juzTitle(juz: number): string {
  return `الجزء ${ORDINALS[juz - 1] ?? juz}`
}

/** Surah and ayah where each of the 30 juz begins */
export const JUZ_STARTS: readonly { surah: number, ayah: number }[] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
].map(([surah, ayah]) => ({ surah: surah!, ayah: ayah! }))

/** Reading route for the start of a juz */
export function juzPath(juz: number): string {
  const start = JUZ_STARTS[juz - 1]
  if (!start) return '/'
  return start.ayah > 1 ? `/${start.surah}/${start.ayah}` : `/${start.surah}`
}
