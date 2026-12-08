import { describe, expect, it } from 'vitest'
import type { RecruitmentStatus } from '../shared/status/status'
import {
  currentStatus,
  dateApplied,
  dateFound,
  lastStatusChangedAt,
  sortHistory,
  startOfLocalDay,
  timelineProblem,
} from './rules'
import type { DemoHistoryEntry } from './store'

// The backend's history rules (CLAUDE.md, "Status history and application fields"), as the demo applies them.
// Tests run in Europe/Warsaw: UTC+1 in winter.

let lastId = 0

/** A history entry; ids grow in the order entries are made, like the order they were added. */
function entry(status: RecruitmentStatus, changedAt: string): DemoHistoryEntry {
  lastId += 1
  return { id: lastId, applicationId: 1, status, changedAt, note: null, contactIds: [] }
}

const statuses = (entries: DemoHistoryEntry[]) => entries.map(({ status }) => status)

describe('sortHistory', () => {
  it('puts FOUND first whatever its time, then the rest by time', () => {
    const history = [
      entry('HR_SCREEN', '2026-11-10T10:00:00Z'),
      entry('FOUND', '2026-11-20T10:00:00Z'),
      entry('APPLIED', '2026-11-05T10:00:00Z'),
    ]
    expect(statuses(sortHistory(history))).toEqual(['FOUND', 'APPLIED', 'HR_SCREEN'])
  })

  it('orders entries of the same moment by id, the order they were added', () => {
    const applied = entry('APPLIED', '2026-11-05T10:00:00Z')
    const screen = entry('HR_SCREEN', '2026-11-05T10:00:00Z')
    expect(statuses(sortHistory([screen, applied]))).toEqual(['APPLIED', 'HR_SCREEN'])
  })

  it('leaves the given list as it was', () => {
    const history = [entry('APPLIED', '2026-11-05T10:00:00Z'), entry('FOUND', '2026-11-01T10:00:00Z')]
    sortHistory(history)
    expect(statuses(history)).toEqual(['APPLIED', 'FOUND'])
  })
})

describe('values read from the history', () => {
  const history = sortHistory([
    entry('FOUND', '2026-11-01T23:30:00Z'),
    entry('APPLIED', '2026-11-03T09:00:00Z'),
    entry('HR_SCREEN', '2026-11-12T09:00:00Z'),
  ])

  it('takes the current status from the last entry, FOUND with no other', () => {
    expect(currentStatus(history)).toBe('HR_SCREEN')
    expect(currentStatus(sortHistory([entry('FOUND', '2026-11-01T10:00:00Z')]))).toBe('FOUND')
    expect(currentStatus([])).toBe('FOUND')
  })

  it('takes the dates found and applied as local days', () => {
    // 23:30 UTC on 1 November is already 2 November in Warsaw
    expect(dateFound(history)).toBe('2026-11-02')
    expect(dateApplied(history)).toBe('2026-11-03')
    expect(dateApplied(sortHistory([entry('FOUND', '2026-11-01T10:00:00Z')]))).toBeNull()
  })

  it('takes the last change from the latest entry of any kind', () => {
    expect(lastStatusChangedAt(history)).toBe('2026-11-12T09:00:00Z')
    const foundLate = sortHistory([entry('FOUND', '2026-11-20T10:00:00Z'), entry('APPLIED', '2026-11-05T10:00:00Z')])
    expect(lastStatusChangedAt(foundLate)).toBe('2026-11-20T10:00:00Z')
  })

  it('turns a typed date into the start of that local day, in winter and summer', () => {
    expect(startOfLocalDay('2026-12-01')).toBe('2026-11-30T23:00:00.000Z')
    expect(startOfLocalDay('2026-07-01')).toBe('2026-06-30T22:00:00.000Z')
  })
})

describe('timelineProblem', () => {
  const at = (day: number) => `2026-11-${String(day).padStart(2, '0')}T10:00:00Z`
  const timeline = (...entries: [RecruitmentStatus, number][]) =>
    sortHistory(entries.map(([status, day]) => entry(status, at(day))))

  it('accepts a valid timeline', () => {
    expect(timelineProblem(timeline(['FOUND', 1], ['APPLIED', 2], ['HR_SCREEN', 5], ['REJECTED', 9]))).toBeNull()
  })

  it('accepts applying on the day the offer was found', () => {
    expect(timelineProblem(timeline(['FOUND', 3], ['APPLIED', 3]))).toBeNull()
  })

  it('lets GHOSTED be followed by a later stage', () => {
    expect(timelineProblem(timeline(['FOUND', 1], ['APPLIED', 2], ['GHOSTED', 20], ['HR_SCREEN', 25]))).toBeNull()
  })

  it('needs FOUND, and only one', () => {
    expect(timelineProblem(timeline(['APPLIED', 2]))).toBe('The history must start with FOUND')
    expect(timelineProblem(timeline(['FOUND', 1], ['FOUND', 2])))
      .toBe('The history can have only one FOUND entry')
  })

  it.each(['ACCEPTED', 'REJECTED', 'WITHDRAWN'] as const)('keeps %s, which ends the process, last', (terminal) => {
    expect(timelineProblem(timeline(['FOUND', 1], ['APPLIED', 2], [terminal, 5], ['HR_SCREEN', 6])))
      .toMatch(/ends the process, so it must be the last entry$/)
  })

  it('names the status that must be last', () => {
    expect(timelineProblem(timeline(['FOUND', 1], ['REJECTED', 5], ['HR_SCREEN', 6])))
      .toBe('Rejected ends the process, so it must be the last entry')
  })

  it('refuses applying before the offer was found', () => {
    expect(timelineProblem(timeline(['FOUND', 5], ['APPLIED', 3])))
      .toBe('The application cannot be sent before it was found')
  })
})
