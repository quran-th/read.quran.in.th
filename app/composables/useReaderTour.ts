export type ReaderLayout = 'spread' | 'pane' | 'phone'

export interface TourStep {
  /**
   * The release that brought this step in. A reader who saw an earlier tour is
   * shown only the steps released since, so tag a new step with the version it ships in.
   */
  since: string
  /** `data-tour` value of the element to spotlight */
  target: string
  title: string
  body: string
  /** A looping gesture played over the spotlit area, for touch-only actions */
  gesture?: 'swipe'
  /** Listed under the body: a bold topic, then a short line on it */
  points?: { title: string, body: string }[]
  /** A fixed snapshot shown in the card, so a step can show a layout without moving the reader */
  image?: { src: string, alt: string }
}

const hifzStep: TourStep = {
  since: '1.45.0',
  target: 'hifz',
  title: 'โหมดท่องจำ',
  body: 'แบ่งหน้ามุศฮัฟเป็นช่วงสีแบบมุศฮัฟฮาฟาซัน ช่วยแบ่งส่วนท่องจำและทบทวนในแต่ละหน้า',
  points: [
    { title: 'แถบสี', body: 'แต่ละหน้าแบ่งเป็น 3–4 ช่วง ตัดที่ท้ายอายะห์เสมอ สีเดียวกับแถบข้างคำแปล' },
    { title: 'ทดสอบความจำ', body: 'ขณะเปิดแถบสี แตะอายะห์ที่จะเริ่มท่อง อายะห์ถัดไปทั้งหมดบนหน้าจอจะถูกซ่อน แล้วแตะต่อเพื่อเฉลยทีละอายะห์' },
  ],
}

const bookmarkStep: TourStep = {
  since: '1.46.0',
  target: 'bookmark',
  title: 'คั่นหน้า',
  body: 'แตะที่คั่นมุมบนของหน้าเพื่อคั่นหน้านั้นไว้ แล้วกลับมาอ่านต่อได้จากคลังของฉัน',
}

const indexStep: TourStep = {
  since: '1.67.2',
  target: 'index',
  title: 'ซูเราะห์และคลังของฉัน',
  body: 'แตะชื่อซูเราะห์เพื่อเปิดรายชื่อทั้ง 114 ซูเราะห์ เลือกตามญุซ หรือกลับหน้าหลัก สามารถเปิดแท็บคลังเพื่อดูที่คั่นหน้า รายการที่อ่านล่าสุด และหน้าที่กำลังท่องจำได้ ส่วนการไปยังอายะห์ที่ต้องการ ใช้ช่องค้นหา',
}

// Without a translation column beside the page, a tap opens the ayah card
const ayahCardStep: TourStep = {
  since: '1.52.0',
  target: 'page',
  title: 'แตะอายะห์เพื่ออ่านคำแปล',
  body: 'แตะคำใดก็ได้บนหน้ามุศฮัฟเพื่อเปิดคำแปลของอายะห์นั้นจากด้านล่าง สามารถฟังเสียงอ่าน คั่น แชร์ หรือเลื่อนไปอายะห์ก่อนหน้าและถัดไปได้จากการ์ดนี้',
}

const settingsStep: TourStep = {
  since: '1.32.0',
  target: 'settings',
  title: 'ตั้งค่าการอ่าน',
  body: 'ปรับการอ่านให้เหมาะกับคุณได้ที่นี่',
  points: [
    { title: 'คำแปล', body: 'เลือกฉบับแปลภาษาไทยที่ต้องการอ่าน' },
    { title: 'รูปแบบตัวอักษร', body: 'เลือกอักษรอาหรับแบบอุษมานีย์ มะญีด หรือตัจวีด' },
    { title: 'ขนาดอักษร', body: 'ปรับขนาดตัวอักษรให้อ่านสบายตา' },
    { title: 'ดูวิธีใช้งานอีกครั้ง', body: 'เปิดคำแนะนำชุดนี้ได้ทุกเมื่อ' },
  ],
}

const STORAGE_PREFIX = 'reader-tour-seen:'
// Private-mode browsers can refuse localStorage; then the tour only stays dismissed for this visit
const seenThisVisit = new Map<ReaderLayout, string>()

function compareVersions(a: string, b: string) {
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const isVersion = (value: string | null): value is string => !!value && /^\d+\.\d+\.\d+$/.test(value)

/** The newest tour version this reader has seen on a layout, or null if none */
function seenTourVersion(layout: ReaderLayout): string | null {
  const inMemory = seenThisVisit.get(layout) ?? null
  let stored: string | null = null
  try {
    stored = window.localStorage.getItem(STORAGE_PREFIX + layout)
  }
  catch {
    // in-memory value only
  }
  const versions = [inMemory, stored].filter(isVersion)
  return versions.sort(compareVersions).at(-1) ?? null
}

/**
 * The page and what sits on it come first, in the order authored; then the bar's buttons, left to right as
 * this layout places them (the phone's bottom bar, a tablet's or desktop's top bar), so the tour never jumps back.
 */
export function orderByScreen(steps: TourStep[]): TourStep[] {
  const left = (step: TourStep) => {
    const el = Array.from(document.querySelectorAll<HTMLElement>(`header [data-tour="${step.target}"]`))
      .find(e => e.getClientRects().length > 0)
    return el ? el.getBoundingClientRect().left : null
  }
  const placed = steps.map((step, i) => ({ step, i, x: left(step) }))
  const page = placed.filter(s => s.x === null).map(s => s.step)
  const bar = placed.filter(s => s.x !== null).sort((a, b) => a.x! - b.x! || a.i - b.i).map(s => s.step)
  return [...page, ...bar]
}

/** The steps a reader hasn't seen yet: all of them on a first visit, then only newer releases' */
export function unseenTourSteps(layout: ReaderLayout, steps: TourStep[]): TourStep[] {
  const seen = seenTourVersion(layout)
  return seen ? steps.filter(step => compareVersions(step.since, seen) > 0) : steps
}

/** True once the reader has seen some version of this layout's tour */
export function hasSeenAnyReaderTour(layout: ReaderLayout) {
  return seenTourVersion(layout) !== null
}

/** Records the newest version among the layout's steps, so the next release's steps show on their own */
export function markReaderTourSeen(layout: ReaderLayout, steps: TourStep[]) {
  const newest = steps.map(step => step.since).sort(compareVersions).at(-1)
  if (!newest) return
  const seen = seenTourVersion(layout)
  if (seen && compareVersions(seen, newest) >= 0) return
  seenThisVisit.set(layout, newest)
  try {
    window.localStorage.setItem(STORAGE_PREFIX + layout, newest)
  }
  catch {
    // in-memory value above is enough
  }
}

/**
 * Each layout shows different controls, so each gets its own tour, seen once.
 * `verseTapWorks` is false when no translation column is on screen to highlight; a tap then opens the ayah card.
 * `mouse` swaps swiping for clicking the page edge, which only exists for a mouse or trackpad.
 */
export function readerTourSteps(layout: ReaderLayout, verseTapWorks: boolean, mouse: boolean): TourStep[] {
  if (layout === 'phone') {
    return [
      ayahCardStep,
      mouse
        ? { since: '1.32.0', target: 'edge', title: 'พลิกหน้า', body: 'คลิกขอบซ้ายของหน้าหรือกดปุ่ม ← เพื่อไปหน้าถัดไป และคลิกขอบขวาหรือกดปุ่ม → เพื่อย้อนกลับ ตามทิศการอ่านของมุศฮัฟ' }
        : { since: '1.32.0', target: 'page', gesture: 'swipe', title: 'ปัดเพื่อพลิกหน้า', body: 'ปัดไปทางขวาเพื่อไปหน้าถัดไป และปัดไปทางซ้ายเพื่อย้อนกลับ ตามทิศการอ่านของมุศฮัฟ' },
      bookmarkStep,
      indexStep,
      hifzStep,
      { since: '1.45.0', target: 'listen', title: 'ฟังเสียงอ่าน', body: 'ฟังการอ่านอัลกุรอาน เริ่มจากอายะห์แรกของหน้านี้' },
      settingsStep,
    ]
  }

  const verseTap: TourStep = {
    since: '1.32.0',
    target: 'page',
    title: 'แตะอายะห์เพื่อหาคำแปล',
    body: 'แตะคำใดก็ได้บนหน้ามุศฮัฟ คำแปลของอายะห์นั้นจะถูกเน้นในคอลัมน์ข้าง ๆ',
  }
  const common: TourStep[] = [
    // Page edges are click zones for a mouse only; touch screens turn by swiping
    mouse
      ? {
          since: '1.32.0',
          target: 'edge',
          title: 'พลิกหน้า',
          body: 'คลิกขอบซ้ายของหน้าเพื่อไปหน้าถัดไป และขอบขวาเพื่อย้อนกลับ ตามแบบมุศฮัฟ หรือใช้ปุ่ม ← → บนแป้นพิมพ์',
        }
      : {
          since: '1.32.0',
          target: 'page',
          gesture: 'swipe',
          title: 'ปัดเพื่อพลิกหน้า',
          body: 'ปัดไปทางขวาเพื่อไปหน้าถัดไป และปัดไปทางซ้ายเพื่อย้อนกลับ ตามทิศการอ่านของมุศฮัฟ',
        },
    bookmarkStep,
    hifzStep,
    { since: '1.32.0', target: 'listen', title: 'ฟังเสียงอ่าน', body: 'ฟังการอ่านอัลกุรอาน เริ่มจากอายะห์แรกของหน้านี้ เปิดเสียงคำแปลภาษาไทยเพิ่มได้ที่แถบเครื่องเล่น' },
    settingsStep,
    indexStep,
  ]

  if (layout === 'pane') {
    return [
      verseTapWorks ? verseTap : ayahCardStep,
      ...common,
      { since: '1.32.0', target: 'translation', title: 'เปิด–ปิดคำแปล', body: 'หน้ามุศฮัฟแสดงเต็มจอ เปิดคอลัมน์คำแปลไว้ข้างหน้าได้เมื่อต้องการ หรือแตะอายะห์เพื่ออ่านคำแปลจากด้านล่าง' },
    ]
  }

  return [
    ...(verseTapWorks ? [verseTap] : []),
    ...common,
  ]
}
