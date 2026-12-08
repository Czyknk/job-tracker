import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  daysAgo,
  formatDate,
  formatDateTime,
  formatDayHeading,
  formatTime,
  fromDateTimeLocal,
  relativeDays,
  relativeTime,
  toDateTimeLocal,
  todayIso,
  toIsoDate,
} from './dates'

// Tests run in Europe/Warsaw (vitest.config.ts): UTC+1 in winter, UTC+2 in summer. In 2026 summer time starts on
// 29 March (02:00 → 03:00) and ends on 25 October (03:00 → 02:00).

/** A moment given in Warsaw time, e.g. local(2026, 3, 29, 1, 30) for 29 March 2026, 01:30. */
function local(year: number, month: number, day: number, hours = 12, minutes = 0): Date {
  return new Date(year, month - 1, day, hours, minutes)
}

describe('local calendar dates', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('takes today from local time, not UTC, around midnight', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 00:30 in Warsaw on 1 December is still 30 November in UTC
    vi.setSystemTime(new Date('2026-11-30T23:30:00Z'))
    expect(todayIso()).toBe('2026-12-01')
  })

  it('writes a local Date as YYYY-MM-DD with leading zeros', () => {
    expect(toIsoDate(local(2026, 3, 5))).toBe('2026-03-05')
  })
})

describe('datetime-local inputs', () => {
  it('shows an instant in local time, in winter and in summer', () => {
    expect(toDateTimeLocal('2026-01-15T08:30:00Z')).toBe('2026-01-15T09:30')
    expect(toDateTimeLocal('2026-07-15T08:30:00Z')).toBe('2026-07-15T10:30')
  })

  it('shows the local date when the UTC date is the day before', () => {
    expect(toDateTimeLocal('2026-11-30T23:30:00Z')).toBe('2026-12-01T00:30')
  })

  it('turns the input back into the same instant', () => {
    for (const instant of ['2026-01-15T08:30:00.000Z', '2026-07-15T08:30:00.000Z']) {
      expect(fromDateTimeLocal(toDateTimeLocal(instant))).toBe(instant)
    }
  })

  it('reads the input around both clock changes', () => {
    // Just before summer time starts, and just after
    expect(fromDateTimeLocal('2026-03-29T01:30')).toBe('2026-03-29T00:30:00.000Z')
    expect(fromDateTimeLocal('2026-03-29T03:30')).toBe('2026-03-29T01:30:00.000Z')
    // After summer time ends, the clock is an hour behind UTC again
    expect(fromDateTimeLocal('2026-10-25T04:00')).toBe('2026-10-25T03:00:00.000Z')
  })
})

describe('formatting', () => {
  it('formats a plain date as that day, not the UTC midnight read in local time', () => {
    expect(formatDate('2026-11-28')).toBe('28 Nov 2026')
  })

  it('formats instants in local time', () => {
    expect(formatDate('2026-11-30T23:30:00Z')).toBe('1 Dec 2026')
    expect(formatDateTime('2026-07-15T08:30:00Z')).toBe('15 Jul 2026, 10:30')
    expect(formatTime('2026-01-15T08:05:00Z')).toBe('09:05')
  })
})

describe('daysAgo', () => {
  const now = local(2026, 12, 1, 15)

  it('counts calendar days, not 24-hour periods', () => {
    expect(daysAgo('2026-12-01', now)).toBe(0)
    expect(daysAgo('2026-11-30', now)).toBe(1)
    // 23:59 yesterday is a day ago, though only 15 hours have passed
    expect(daysAgo(local(2026, 11, 30, 23, 59).toISOString(), now)).toBe(1)
    // 00:01 today is today, though 15 hours have passed
    expect(daysAgo(local(2026, 12, 1, 0, 1).toISOString(), now)).toBe(0)
  })

  it('is negative for the future', () => {
    expect(daysAgo('2026-12-04', now)).toBe(-3)
  })

  it('counts whole days across both clock changes, whose days are 23 and 25 hours long', () => {
    expect(daysAgo('2026-03-28', local(2026, 3, 30))).toBe(2)
    expect(daysAgo('2026-10-24', local(2026, 10, 26))).toBe(2)
    expect(daysAgo('2026-03-29', local(2026, 3, 29, 0, 30))).toBe(0)
    expect(daysAgo('2026-10-25', local(2026, 10, 25, 23, 30))).toBe(0)
  })
})

describe('west of UTC', () => {
  // East of UTC, reading "2026-11-28" as UTC midnight still lands on 28 November, so the Warsaw zone of the tests
  // cannot tell whether plain dates are read as local days. In New York UTC midnight is the evening before.
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads a plain date as that local day', () => {
    vi.stubEnv('TZ', 'America/New_York')
    const noon = new Date(2026, 10, 28, 12)
    expect(daysAgo('2026-11-28', noon)).toBe(0)
    expect(formatDayHeading('2026-11-28', noon)).toBe('Today')
    expect(toDateTimeLocal('2026-11-28')).toBe('2026-11-28T00:00')
  })

  it('leaves the Warsaw zone for the tests after it', () => {
    expect(new Date('2026-01-15T12:00:00Z').getTimezoneOffset()).toBe(-60)
  })
})

describe('relative wording', () => {
  const now = local(2026, 12, 1, 15)

  it('names the day of the Today view headings', () => {
    expect(formatDayHeading('2026-12-01', now)).toBe('Today')
    expect(formatDayHeading('2026-12-02', now)).toBe('Tomorrow')
    // Later days get the weekday and date; the punctuation depends on the ICU version ("Thu 3 Dec", "Thu, 3 Dec")
    expect(formatDayHeading('2026-12-03', now)).toMatch(/^Thu,? 3 Dec$/)
    // An instant late today in local time, already tomorrow in no zone that matters here
    expect(formatDayHeading(local(2026, 12, 1, 23, 30).toISOString(), now)).toBe('Today')
  })

  it('uses minutes, then hours, then calendar days', () => {
    const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString()
    expect(relativeTime(ago(0), now)).toBe('just now')
    expect(relativeTime(ago(5), now)).toBe('5 minutes ago')
    expect(relativeTime(ago(59), now)).toBe('59 minutes ago')
    expect(relativeTime(ago(60), now)).toBe('1 hour ago')
    expect(relativeTime(ago(11 * 60), now)).toBe('11 hours ago')
    // From 12 hours on, calendar days: 13 hours before 15:00 is 02:00 the same day
    expect(relativeTime(ago(13 * 60), now)).toBe('today')
    expect(relativeTime(ago(20 * 60), now)).toBe('yesterday')
  })

  it('words calendar days in both directions', () => {
    expect(relativeDays('2026-12-01', now)).toBe('today')
    expect(relativeDays('2026-11-30', now)).toBe('yesterday')
    expect(relativeDays('2026-11-28', now)).toBe('3 days ago')
    expect(relativeDays('2026-12-03', now)).toBe('in 2 days')
  })
})
