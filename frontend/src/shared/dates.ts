/**
 * Date helpers for the UI. The API sends dates as ISO strings: plain dates ("2026-11-28") for days and instants
 * ("2026-11-27T23:00:00Z") for moments. Everything shown to the user is in the browser's local time.
 */

const LOCALE = 'en-GB'

const dateFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const longDateFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
const dayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' })

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Today's date in local time as "YYYY-MM-DD". (toISOString() would give the UTC date, a day off around midnight.) */
export function todayIso(): string {
  return toIsoDate(new Date())
}

/** A local Date as "YYYY-MM-DD". */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * An instant (or Date) as the value of an <input type="datetime-local">: local "YYYY-MM-DDTHH:mm".
 * (instant.slice(0, 16) would show UTC time as if it were local.)
 */
export function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === 'string' ? parse(value) : value
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${toIsoDate(date)}T${hours}:${minutes}`
}

/** The value of an <input type="datetime-local"> (local time) as an ISO instant for the API. */
export function fromDateTimeLocal(value: string): string {
  // "YYYY-MM-DDTHH:mm" without an offset is read as local time
  return new Date(value).toISOString()
}

/** "28 Nov 2026" for a plain date or an instant. */
export function formatDate(value: string): string {
  return dateFormat.format(parse(value))
}

/** "28 Nov 2026, 09:30" for an instant. */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(parse(value))
}

/** Whole calendar days from the given date or instant until today (local time); negative for the future. */
export function daysAgo(value: string, now: Date = new Date()): number {
  const then = parse(value)
  const startOfThen = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate())
  const startOfToday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((startOfToday - startOfThen) / MS_PER_DAY)
}

/** "Sunday, 29 November" for a Date (the heading of the Today view). */
export function formatLongDate(date: Date): string {
  return longDateFormat.format(date)
}

/**
 * "Today", "Tomorrow", or "Tue 2 Dec": a day heading for an instant or a plain date. The browser's ICU decides the
 * punctuation of the last form, so some show "Tue, 2 Dec".
 */
export function formatDayHeading(value: string, now: Date = new Date()): string {
  const offset = -daysAgo(value, now)
  if (offset === 0) return 'Today'
  if (offset === 1) return 'Tomorrow'
  return dayFormat.format(parse(value))
}

/** "09:30" for an instant, in local time. */
export function formatTime(value: string): string {
  return timeFormat.format(parse(value))
}

/** "just now", "5 minutes ago", "2 hours ago", then calendar days ("yesterday", "3 days ago"). */
export function relativeTime(value: string, now: Date = new Date()): string {
  const minutes = Math.round((now.getTime() - parse(value).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return relativeFormat.format(-minutes, 'minute')
  if (minutes < 12 * 60) return relativeFormat.format(-Math.round(minutes / 60), 'hour')
  return relativeDays(value, now)
}

/** "today", "yesterday", "3 days ago", "in 2 days". */
export function relativeDays(value: string, now: Date = new Date()): string {
  return relativeFormat.format(-daysAgo(value, now), 'day')
}

// A plain "YYYY-MM-DD" is read as local midnight; new Date() alone would read it as UTC midnight
function parse(value: string): Date {
  const plainDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (plainDate) {
    return new Date(Number(plainDate[1]), Number(plainDate[2]) - 1, Number(plainDate[3]))
  }
  return new Date(value)
}
