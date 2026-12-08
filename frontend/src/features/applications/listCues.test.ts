import { describe, expect, it } from 'vitest'
import type { Settings } from '../../shared/api/settingsApi'
import { formatDateTime } from '../../shared/dates'
import type { ApplicationListItem } from './applicationTypes'
import { rowCues } from './listCues'

// 1 December 2026, 15:00 in Warsaw (tests run in Europe/Warsaw)
const NOW = new Date(2026, 11, 1, 15)
const SETTINGS: Settings = { staleDays: 14, deadlineDays: 7 }

/** A list row: found today, nothing planned; each test changes what it is about. */
function item(change: Partial<ApplicationListItem> = {}): ApplicationListItem {
  return {
    id: 1,
    companyId: 1,
    companyName: 'Acme',
    position: 'Java developer',
    offerUrl: null,
    source: 'LINKEDIN',
    location: null,
    workMode: null,
    employmentType: null,
    seniorityLevel: null,
    salary: null,
    deadline: null,
    dateFound: '2026-12-01',
    dateApplied: null,
    currentStatus: 'FOUND',
    lastStatusChangedAt: new Date(2026, 11, 1, 9).toISOString(),
    archived: false,
    nextStepAt: null,
    nextStepNote: null,
    version: 0,
    createdAt: new Date(2026, 11, 1, 9).toISOString(),
    updatedAt: new Date(2026, 11, 1, 9).toISOString(),
    ...change,
  }
}

function labels(change: Partial<ApplicationListItem>, settings: Settings | null = SETTINGS): string[] {
  return rowCues(item(change), settings, NOW).map((cue) => cue.label)
}

/** A day before NOW at the same hour, as an instant. */
function daysBefore(days: number): string {
  return new Date(2026, 11, 1 - days, 15).toISOString()
}

describe('deadline cue', () => {
  it.each([
    ['2026-12-01', 'Deadline today'],
    ['2026-12-02', 'Deadline tomorrow'],
    ['2026-12-03', 'Deadline in 2 days'],
    ['2026-12-08', 'Deadline in 7 days'],
    ['2026-11-30', 'Deadline passed'],
  ])('for a deadline on %s says "%s"', (deadline, label) => {
    expect(labels({ deadline })).toEqual([label])
  })

  it('stays quiet beyond the "soon" threshold', () => {
    expect(labels({ deadline: '2026-12-09' })).toEqual([])
  })

  it('follows the threshold from the settings', () => {
    expect(labels({ deadline: '2026-12-09' }, { ...SETTINGS, deadlineDays: 8 })).toEqual(['Deadline in 8 days'])
  })

  it('matters only until the application is sent', () => {
    expect(labels({ deadline: '2026-12-02', currentStatus: 'APPLIED' })).toEqual([])
  })

  it('is a warning', () => {
    expect(rowCues(item({ deadline: '2026-12-02' }), SETTINGS, NOW)[0])
      .toMatchObject({ kind: 'deadline', warning: true })
  })
})

describe('no response cue', () => {
  it('appears once the wait reaches the threshold, counted in calendar days', () => {
    expect(labels({ currentStatus: 'APPLIED', lastStatusChangedAt: daysBefore(13) })).toEqual([])
    expect(labels({ currentStatus: 'APPLIED', lastStatusChangedAt: daysBefore(14) }))
      .toEqual(['No response for 14 days'])
  })

  it('is about applications already sent, not ones only found', () => {
    expect(labels({ currentStatus: 'FOUND', lastStatusChangedAt: daysBefore(30) })).toEqual([])
  })

  it('counts from the last status change, at any open stage', () => {
    expect(labels({ currentStatus: 'TECH_INTERVIEW', lastStatusChangedAt: daysBefore(20) }))
      .toEqual(['No response for 20 days'])
  })
})

describe('next step cue', () => {
  const tomorrowAt10 = new Date(2026, 11, 2, 10).toISOString()

  it('shows the planned step with its note', () => {
    expect(rowCues(item({ nextStepAt: tomorrowAt10, nextStepNote: 'Call with HR' }), SETTINGS, NOW)).toEqual([{
      kind: 'next-step',
      label: `Next: Call with HR, ${formatDateTime(tomorrowAt10)}`,
      warning: false,
    }])
  })

  it('leaves the note out when there is none', () => {
    expect(labels({ nextStepAt: tomorrowAt10 })).toEqual([`Next: ${formatDateTime(tomorrowAt10)}`])
  })

  it('warns once its day is over, but not earlier the same day', () => {
    const yesterday = new Date(2026, 10, 30, 10).toISOString()
    const thisMorning = new Date(2026, 11, 1, 9).toISOString()
    expect(rowCues(item({ nextStepAt: yesterday }), SETTINGS, NOW)[0]).toMatchObject({
      label: `Next step was on ${formatDateTime(yesterday)}`,
      warning: true,
    })
    expect(rowCues(item({ nextStepAt: thisMorning }), SETTINGS, NOW)[0]).toMatchObject({ warning: false })
  })

  it('does not need the settings', () => {
    expect(labels({ nextStepAt: tomorrowAt10 }, null)).toHaveLength(1)
  })
})

describe('rows without cues', () => {
  const everything: Partial<ApplicationListItem> = {
    deadline: '2026-12-02',
    lastStatusChangedAt: daysBefore(30),
    nextStepAt: daysBefore(1),
  }

  it.each(['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'GHOSTED'] as const)('a closed one (%s) gets none', (status) => {
    expect(labels({ ...everything, currentStatus: status })).toEqual([])
  })

  it('an archived one gets none', () => {
    expect(labels({ ...everything, currentStatus: 'APPLIED', archived: true })).toEqual([])
  })

  it('before the settings load there are no threshold cues', () => {
    expect(labels({ deadline: '2026-12-02' }, null)).toEqual([])
    expect(labels({ currentStatus: 'APPLIED', lastStatusChangedAt: daysBefore(30) }, null)).toEqual([])
  })

  it('cues come in a fixed order: deadline, no response, next step', () => {
    const tomorrowAt10 = new Date(2026, 11, 2, 10).toISOString()
    const kinds = (status: ApplicationListItem['currentStatus']) => rowCues(
      item({ ...everything, nextStepAt: tomorrowAt10, currentStatus: status }), SETTINGS, NOW,
    ).map((cue) => cue.kind)
    expect(kinds('FOUND')).toEqual(['deadline', 'next-step'])
    expect(kinds('APPLIED')).toEqual(['stale', 'next-step'])
  })
})
