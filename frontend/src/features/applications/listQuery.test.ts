import { describe, expect, it } from 'vitest'
import type { Settings } from '../../shared/api/settingsApi'
import {
  CLEARED_FILTERS,
  hasFilters,
  type ListQuery,
  PAGE_SIZE,
  parseListQuery,
  toApiParams,
  toSearchParams,
} from './listQuery'

const DEFAULTS: ListQuery = {
  view: 'active', q: '', sort: 'activity', page: 0, status: undefined, companyId: undefined, cue: undefined,
}
const SETTINGS: Settings = { staleDays: 14, deadlineDays: 7 }

function parse(query: string): ListQuery {
  return parseListQuery(new URLSearchParams(query))
}

// The app's lib has DOM without DOM.Iterable, so URLSearchParams is not iterable for TypeScript
function asObject(params: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {}
  params.forEach((value, key) => {
    result[key] = value
  })
  return result
}

describe('parseListQuery', () => {
  it('gives the defaults for a plain /applications', () => {
    expect(parse('')).toEqual(DEFAULTS)
  })

  it('reads every setting, with the page 1-based in the URL and 0-based in the query', () => {
    expect(parse('view=active&status=APPLIED&company=12&q=java&sort=deadline&cue=stale&page=3')).toEqual({
      view: 'active', status: 'APPLIED', companyId: 12, q: 'java', sort: 'deadline', cue: 'stale', page: 2,
    })
  })

  it.each([
    ['an unknown tab', 'view=board', { view: 'active' }],
    ['an unknown status', 'status=HIRED', { status: undefined }],
    ['a lower-case status', 'status=applied', { status: undefined }],
    ['an unknown sort', 'sort=salary', { sort: 'activity' }],
    ['an unknown quick filter', 'cue=urgent', { cue: undefined }],
    ['a company that is not a number', 'company=acme', { companyId: undefined }],
    ['a company id of 0', 'company=0', { companyId: undefined }],
    ['a negative company id', 'company=-4', { companyId: undefined }],
    ['a fractional company id', 'company=2.5', { companyId: undefined }],
    ['page 0', 'page=0', { page: 0 }],
    ['page 1, the first one', 'page=1', { page: 0 }],
    ['a negative page', 'page=-2', { page: 0 }],
    ['a page that is not a number', 'page=last', { page: 0 }],
  ])('falls back to the default for %s', (_case, query, expected) => {
    expect(parse(query)).toMatchObject(expected)
  })

  it.each([
    ['view=constructor', { view: 'active' }],
    ['view=__proto__', { view: 'active' }],
    ['sort=toString', { sort: 'activity' }],
    ['cue=hasOwnProperty', { cue: undefined }],
  ])('rejects %s, a key every object inherits', (query, expected) => {
    const parsed = parse(query)
    expect(parsed).toMatchObject(expected)
    expect(toApiParams(parsed, SETTINGS)).toMatchObject({ active: true, sort: ['lastStatusChangedAt,desc'] })
  })

  it('keeps a quick filter only on the Active tab', () => {
    expect(parse('cue=deadline').cue).toBe('deadline')
    expect(parse('view=active&cue=deadline').cue).toBe('deadline')
    expect(parse('view=closed&cue=deadline').cue).toBeUndefined()
    expect(parse('view=all&cue=stale').cue).toBeUndefined()
  })
})

describe('toSearchParams', () => {
  it('leaves the defaults out, so the URL of the default view stays clean', () => {
    expect(toSearchParams(DEFAULTS).toString()).toBe('')
  })

  it('writes every non-default setting, the page 1-based', () => {
    const params = toSearchParams({
      ...DEFAULTS, view: 'all', status: 'GHOSTED', companyId: 5, q: 'java', sort: 'found', page: 1,
    })
    expect(asObject(params)).toEqual({
      view: 'all', status: 'GHOSTED', company: '5', q: 'java', sort: 'found', page: '2',
    })
  })

  it('trims the search and leaves out one made of spaces', () => {
    expect(toSearchParams({ ...DEFAULTS, q: '  java  ' }).get('q')).toBe('java')
    expect(toSearchParams({ ...DEFAULTS, q: '   ' }).has('q')).toBe(false)
  })

  it('leaves out a quick filter outside the Active tab', () => {
    expect(toSearchParams({ ...DEFAULTS, view: 'archived', cue: 'stale' }).has('cue')).toBe(false)
  })

  it.each<[string, ListQuery]>([
    ['the defaults', DEFAULTS],
    ['a filtered Active tab', { ...DEFAULTS, status: 'HR_SCREEN', companyId: 3, q: 'react', cue: 'stale', page: 4 }],
    ['the Closed tab sorted by deadline', { ...DEFAULTS, view: 'closed', sort: 'deadline' }],
    ['the Archived tab', { ...DEFAULTS, view: 'archived', q: 'kotlin' }],
  ])('round-trips %s through the URL', (_case, query) => {
    expect(parseListQuery(toSearchParams(query))).toEqual(query)
  })
})

describe('toApiParams', () => {
  it('maps each tab to its API filter', () => {
    expect(toApiParams(DEFAULTS, SETTINGS)).toMatchObject({ active: true })
    expect(toApiParams({ ...DEFAULTS, view: 'closed' }, SETTINGS)).toMatchObject({ active: false, archived: 'ACTIVE' })
    expect(toApiParams({ ...DEFAULTS, view: 'archived' }, SETTINGS)).toMatchObject({ archived: 'ARCHIVED' })
    expect(toApiParams({ ...DEFAULTS, view: 'all' }, SETTINGS)).toMatchObject({ archived: 'ALL' })
  })

  it('sends the sort, the page and the page size', () => {
    expect(toApiParams({ ...DEFAULTS, sort: 'deadline', page: 2 }, SETTINGS)).toMatchObject({
      sort: ['deadline,asc'], page: 2, size: PAGE_SIZE,
    })
  })

  it('sends the search trimmed, and no search for spaces only', () => {
    expect(toApiParams({ ...DEFAULTS, q: ' java ' }, SETTINGS).q).toBe('java')
    expect(toApiParams({ ...DEFAULTS, q: '  ' }, SETTINGS).q).toBeUndefined()
  })

  it('turns "No response" into the stale threshold from the settings', () => {
    const params = toApiParams({ ...DEFAULTS, cue: 'stale' }, SETTINGS)
    expect(params.staleDays).toBe(14)
    expect(params.deadlineWithinDays).toBeUndefined()
    expect(params.status).toBeUndefined()
  })

  it('turns "Deadline soon" into the deadline threshold, for offers not applied to yet', () => {
    const params = toApiParams({ ...DEFAULTS, cue: 'deadline' }, SETTINGS)
    expect(params.deadlineWithinDays).toBe(7)
    expect(params.staleDays).toBeUndefined()
    expect(params.status).toEqual(['FOUND'])
  })

  it('lets a status picked by hand win over the FOUND of "Deadline soon"', () => {
    expect(toApiParams({ ...DEFAULTS, cue: 'deadline', status: 'APPLIED' }, SETTINGS).status).toEqual(['APPLIED'])
  })

  it('sends no threshold before the settings are loaded', () => {
    expect(toApiParams({ ...DEFAULTS, cue: 'stale' }, null).staleDays).toBeUndefined()
    expect(toApiParams({ ...DEFAULTS, cue: 'deadline' }, null).deadlineWithinDays).toBeUndefined()
  })
})

describe('filters', () => {
  it.each<[string, Partial<ListQuery>]>([
    ['a search', { q: 'java' }],
    ['a status', { status: 'APPLIED' }],
    ['a company', { companyId: 1 }],
    ['a quick filter', { cue: 'stale' }],
  ])('counts %s as a filter', (_case, change) => {
    expect(hasFilters({ ...DEFAULTS, ...change })).toBe(true)
  })

  it('does not count the tab, the sort, the page or a search of spaces', () => {
    expect(hasFilters({ ...DEFAULTS, view: 'all', sort: 'found', page: 3, q: '   ' })).toBe(false)
  })

  it('clears every filter but keeps the tab, the sort and the page', () => {
    const filtered: ListQuery = {
      view: 'all', status: 'APPLIED', companyId: 2, q: 'java', sort: 'found', cue: 'stale', page: 1,
    }
    const cleared = { ...filtered, ...CLEARED_FILTERS }
    expect(hasFilters(cleared)).toBe(false)
    expect(cleared).toMatchObject({ view: 'all', sort: 'found', page: 1 })
  })
})
