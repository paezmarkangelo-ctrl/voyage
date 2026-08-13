/** Local-date helpers. Dates are carried as `YYYY-MM-DD` strings. */

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

/** Parses as a local date — `new Date('2026-09-14')` would be UTC midnight. */
export function parseISO(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

export function monthLabel(date: Date) {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

export function addMonths(date: Date, n: number) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1)
}

/** Whole days between two ISO dates. */
export function daysBetween(startISO: string, endISO: string) {
  const ms = parseISO(endISO).getTime() - parseISO(startISO).getTime()
  return Math.round(ms / 86_400_000)
}

/**
 * Every cell of a month grid, padded with the leading/trailing days that keep
 * the weeks aligned. Padding days are returned as `null`.
 */
export function monthGrid(month: Date): (Date | null)[] {
  const year = month.getFullYear()
  const m = month.getMonth()
  const first = new Date(year, m, 1)
  const total = new Date(year, m + 1, 0).getDate()

  const cells: (Date | null)[] = Array(first.getDay()).fill(null)
  for (let d = 1; d <= total; d++) cells.push(new Date(year, m, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

/** "September 14 – 21" or "September 28 – October 4" */
export function formatRange(startISO: string, endISO: string) {
  const s = parseISO(startISO)
  const e = parseISO(endISO)
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()
  return sameMonth
    ? `${MONTHS[s.getMonth()]} ${s.getDate()}–${e.getDate()}`
    : `${MONTHS[s.getMonth()]} ${s.getDate()} – ${MONTHS[e.getMonth()]} ${e.getDate()}`
}

const WEEKDAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
]

/** "Monday, September 14" */
export function formatLongDate(iso: string) {
  const d = parseISO(iso)
  return `${WEEKDAY_NAMES[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`
}

/** "Mon, September 14" — the label on an itinerary day. */
export function formatDayLabel(iso: string) {
  const d = parseISO(iso)
  return `${WEEKDAY_NAMES[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`
}

/** Adds whole days to an ISO date and returns a new ISO date. */
export function addDays(iso: string, n: number) {
  const d = parseISO(iso)
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
