const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export function timeAgo(ts: number, now = Date.now()) {
  const diff = now - ts
  if (diff < MIN) return '방금 전'
  if (diff < HOUR) return `${Math.floor(diff / MIN)}분 전`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`
  const days = Math.floor(diff / DAY)
  if (days === 1) return '어제'
  if (days < 7) return `${days}일 전`
  const d = new Date(ts)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

/** 로컬 기준 YYYY-MM-DD */
export function dayKey(ts: number | Date) {
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function startOfDay(ts: number | Date) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export { DAY }
