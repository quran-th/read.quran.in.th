/** "อายะห์ 5–12" within a surah, "5:12–6:3" across surahs or with `qualified` */
export function ayahRangeLabel(start: string, end: string, qualified = false): string {
  const [s1, a1] = start.split(":");
  const [s2, a2] = end.split(":");
  if (s1 !== s2 || qualified) return `${start}–${end}`;
  return a1 === a2 ? `อายะห์ ${a1}` : `อายะห์ ${a1}–${a2}`;
}
