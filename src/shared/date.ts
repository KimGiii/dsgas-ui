/** 날짜 유틸 — 앱 전역이 YYYY-MM-DD 문자열로 날짜를 다룬다 (D-016) */

/** 로컬 타임존 기준 오늘 (YYYY-MM-DD). UTC 변환으로 인한 날짜 밀림 방지 */
export function todayISO(): string {
  return toISODate(new Date())
}

export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** YYYY-MM-DD 문자열에 일수를 더한다 (음수 가능) */
export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  return toISODate(date)
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** "2026-07-06 (월)" 형태의 한글 표시 */
export function formatKoreanDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()]
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} (${weekday})`
}
