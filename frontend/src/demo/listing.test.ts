import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rowCues } from '../features/applications/listCues'
import { toIsoDate } from '../shared/dates'
import type { RecruitmentStatus } from '../shared/status/status'
import { filterApplications, type ListRow, sortRows } from './listing'
import { db, type DemoApplication } from './store'
import { toListItem } from './views'

// The list filters and sorting of GET /api/applications in the demo, on a small data set of its own.
// "Now" is 1 December 2026, 15:00 in Warsaw (the tests' time zone).

const NOW = new Date(2026, 11, 1, 15)

/** An instant some days before NOW, at the given local hour. */
function daysAgo(days: number, hour = 10, minute = 0): string {
  return new Date(2026, 11, 1 - days, hour, minute).toISOString()
}

/** A local date some days from NOW, e.g. inDays(-1) for yesterday. */
function inDays(days: number): string {
  return toIsoDate(new Date(2026, 11, 1 + days))
}

interface Given extends Partial<DemoApplication> {
  id: number
  /** The history after FOUND, as [status, instant]; FOUND itself is 30 days ago unless found is given. */
  history?: [RecruitmentStatus, string][]
  found?: string
}

/** Replaces the demo data with these applications, of two companies. */
function given(...applications: Given[]): void {
  const data = db()
  data.companies = ['Acme', 'Globex'].map((name, index) => ({
    id: index + 1, name, industry: null, website: null, notes: null, createdAt: daysAgo(60), updatedAt: daysAgo(60),
  }))
  data.applications = applications.map(({ history: _history, found: _found, ...application }) => ({
    companyId: 1,
    position: `Position ${application.id}`,
    offerUrl: null,
    source: 'LINKEDIN',
    location: null,
    workMode: null,
    employmentType: null,
    seniorityLevel: null,
    salary: null,
    rawDescription: null,
    deadline: null,
    notes: null,
    archived: false,
    nextStepAt: null,
    nextStepNote: null,
    version: 0,
    documentIds: [],
    createdAt: daysAgo(30),
    updatedAt: daysAgo(30),
    ...application,
  }))
  let entryId = 1000
  data.history = applications.flatMap(({ id, history = [], found = daysAgo(30) }) =>
    [['FOUND', found] as [RecruitmentStatus, string], ...history].map(([status, changedAt]) => {
      entryId += 1
      return { id: entryId, applicationId: id, status, changedAt, note: null, contactIds: [] }
    }))
}

function ids(query = ''): number[] {
  return filterApplications(db().applications, new URLSearchParams(query)).map((row) => row.application.id).sort()
}

function application(id: number): DemoApplication {
  return db().applications.find((candidate) => candidate.id === id)!
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('archive and active filters', () => {
  beforeEach(() => {
    given(
      { id: 1, history: [['APPLIED', daysAgo(5)]] },
      { id: 2, history: [['APPLIED', daysAgo(9)], ['REJECTED', daysAgo(2)]] },
      { id: 3, history: [['APPLIED', daysAgo(9)], ['GHOSTED', daysAgo(2)]] },
      { id: 4, history: [['APPLIED', daysAgo(5)]], archived: true },
    )
  })

  it('hides archived applications by default', () => {
    expect(ids()).toEqual([1, 2, 3])
  })

  it('shows only archived ones, or all, when asked', () => {
    expect(ids('archived=ARCHIVED')).toEqual([4])
    expect(ids('archived=ALL')).toEqual([1, 2, 3, 4])
  })

  it('splits active (open, not archived) from the rest, with GHOSTED closed', () => {
    expect(ids('active=true')).toEqual([1])
    expect(ids('active=false')).toEqual([2, 3, 4])
    expect(ids('active=false&archived=ACTIVE')).toEqual([2, 3])
  })
})

describe('field filters and search', () => {
  beforeEach(() => {
    given(
      { id: 1, position: 'Java Developer', location: 'Kraków', history: [['APPLIED', daysAgo(5)]] },
      { id: 2, position: 'React Developer', companyId: 2, notes: 'Referral from Anna', workMode: 'REMOTE' },
      {
        id: 3,
        position: 'QA Engineer',
        source: 'PRACUJ_PL',
        history: [['APPLIED', daysAgo(3)], ['HR_SCREEN', daysAgo(1)]],
      },
    )
  })

  it('matches any of several statuses', () => {
    expect(ids('status=FOUND')).toEqual([2])
    expect(ids('status=APPLIED&status=HR_SCREEN')).toEqual([1, 3])
  })

  it('filters by company and by fields', () => {
    expect(ids('companyId=2')).toEqual([2])
    expect(ids('source=PRACUJ_PL')).toEqual([3])
    expect(ids('workMode=REMOTE')).toEqual([2])
  })

  it('searches position, company, location and notes, every word, in any case', () => {
    expect(ids('q=developer')).toEqual([1, 2])
    expect(ids('q=globex')).toEqual([2])
    expect(ids('q=KRAKÓW')).toEqual([1])
    expect(ids('q=anna')).toEqual([2])
    expect(ids('q=developer kraków')).toEqual([1])
    expect(ids('q=developer warszawa')).toEqual([])
    expect(ids('q=   ')).toEqual([1, 2, 3])
  })
})

describe('quick filters agree with the cues of the list rows', () => {
  const SETTINGS = { staleDays: 14, deadlineDays: 7 }

  function cueKinds(id: number): string[] {
    return rowCues(toListItem(application(id)), SETTINGS, NOW).map((cue) => cue.kind)
  }

  it('"No response": waiting at least 14 calendar days, the same for both', () => {
    // Last change 12 to 16 days ago, early and late in the day
    const cases = [12, 13, 14, 15, 16].flatMap((days) => [[days, 0, 30], [days, 23, 30]] as const)
    given(...cases.map(([days, hour, minute], index) => ({
      id: index + 1,
      history: [['APPLIED', daysAgo(days, hour, minute)]] as [RecruitmentStatus, string][],
    })))
    const filtered = ids('staleDays=14')
    for (const [index, [days, hour]] of cases.entries()) {
      const id = index + 1
      const expected = days >= 14
      expect(filtered.includes(id), `filter, ${days} days ago at ${hour}h`).toBe(expected)
      expect(cueKinds(id).includes('stale'), `cue, ${days} days ago at ${hour}h`).toBe(expected)
    }
  })

  it('"No response" leaves out offers not applied to yet, closed and archived ones', () => {
    given(
      { id: 1, found: daysAgo(40) },
      { id: 2, history: [['APPLIED', daysAgo(40)], ['REJECTED', daysAgo(30)]] },
      { id: 3, history: [['APPLIED', daysAgo(40)]], archived: true },
    )
    expect(ids('staleDays=14&archived=ALL')).toEqual([])
  })

  it('"Deadline soon": from today to 7 days ahead, the same for both', () => {
    const offsets = [-1, 0, 1, 7, 8]
    given(...offsets.map((days, index) => ({ id: index + 1, deadline: inDays(days) })))
    const filtered = ids('deadlineWithinDays=7')
    for (const [index, days] of offsets.entries()) {
      const id = index + 1
      const soon = days >= 0 && days <= 7
      expect(filtered.includes(id), `filter, deadline in ${days} days`).toBe(soon)
      // A passed deadline has a cue of its own ("Deadline passed"), which the filter does not look for
      const cue = rowCues(toListItem(application(id)), SETTINGS, NOW).find((rowCue) => rowCue.kind === 'deadline')
      expect(Boolean(cue) && cue!.label !== 'Deadline passed', `cue, deadline in ${days} days`).toBe(soon)
    }
  })
})

describe('sortRows', () => {
  function rows(): ListRow[] {
    return filterApplications(db().applications, new URLSearchParams('archived=ALL'))
  }

  function order(...sorts: string[]): number[] | string {
    const sorted = sortRows(rows(), sorts)
    return typeof sorted === 'string' ? sorted : sorted.map((row) => row.application.id)
  }

  beforeEach(() => {
    given(
      { id: 1, position: 'beta', deadline: '2026-12-10' },
      { id: 2, position: 'Alpha', deadline: null },
      { id: 3, position: 'gamma', deadline: '2026-12-05' },
      { id: 4, position: 'alpha', deadline: '2026-12-05' },
    )
  })

  it('puts empty values last going up and first going down, like PostgreSQL', () => {
    expect(order('deadline,asc')).toEqual([4, 3, 1, 2])
    expect(order('deadline,desc')).toEqual([2, 1, 4, 3])
  })

  it('goes up without a direction, and ignores case in positions', () => {
    expect(order('position')).toEqual([4, 2, 1, 3])
  })

  it('applies several sorts in order, and the newest first for full ties', () => {
    expect(order('deadline,asc', 'position,desc')).toEqual([3, 4, 1, 2])
    expect(order('dateFound,asc')).toEqual([4, 3, 2, 1])
  })

  it('refuses a property it cannot sort by, as the API does', () => {
    expect(order('salary,asc')).toBe('Unsupported sort property: salary')
  })

  it.each(['toString', 'constructor', 'hasOwnProperty'])('refuses %s, which every object inherits', (field) => {
    expect(order(`${field},asc`)).toBe(`Unsupported sort property: ${field}`)
  })
})
