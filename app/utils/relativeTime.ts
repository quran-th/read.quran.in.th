/** "เมื่อวาน", "3 ชั่วโมงที่แล้ว" ... for a past timestamp in milliseconds */
export function relativeThai(at: number, now = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return 'เมื่อครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'เมื่อวาน'
  if (days < 30) return `${days} วันที่แล้ว`
  const months = Math.floor(days / 30)
  return months < 12 ? `${months} เดือนที่แล้ว` : `${Math.floor(months / 12)} ปีที่แล้ว`
}
