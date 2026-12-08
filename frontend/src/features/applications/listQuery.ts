import type { Settings } from '../../shared/api/settingsApi'
import { RECRUITMENT_STATUSES } from '../../shared/status/status'
import type { ApplicationListParams } from './applicationApi'
import type { RecruitmentStatus } from './applicationTypes'

/**
 * The state of the application list, kept in the URL query string so back navigation, reload and shared links
 * restore the same view. Defaults are left out of the URL, so the plain /applications stays clean.
 */

export type ListView = 'active' | 'closed' | 'archived' | 'all'
export type ListSort = 'activity' | 'found' | 'deadline'
/** Quick filters of the Active tab, using the server's thresholds. */
export type ListCue = 'stale' | 'deadline'

export interface ListQuery {
  view: ListView
  status?: RecruitmentStatus
  companyId?: number
  q: string
  sort: ListSort
  cue?: ListCue
  /** Zero-based; shown 1-based in the URL. */
  page: number
}

export const PAGE_SIZE = 20

/** Each tab and the API filter behind it. */
export const LIST_VIEWS: Record<ListView, { label: string, params: Pick<ApplicationListParams, 'active' | 'archived'> }> = {
  active: { label: 'Active', params: { active: true } },
  // Finished but not archived yet: what is left to clean up
  closed: { label: 'Closed', params: { active: false, archived: 'ACTIVE' } },
  archived: { label: 'Archived', params: { archived: 'ARCHIVED' } },
  all: { label: 'All', params: { archived: 'ALL' } },
}

export const LIST_SORTS: Record<ListSort, { label: string, param: string }> = {
  activity: { label: 'Recent activity', param: 'lastStatusChangedAt,desc' },
  found: { label: 'Date found', param: 'dateFound,desc' },
  deadline: { label: 'Deadline (soonest)', param: 'deadline,asc' },
}

export const LIST_CUES: Record<ListCue, string> = {
  stale: 'No response',
  deadline: 'Deadline soon',
}

const DEFAULT_QUERY: ListQuery = { view: 'active', q: '', sort: 'activity', page: 0 }

/**
 * Whether a value from the URL is one of the record's own keys. Not `value in record`: that also accepts what every
 * object inherits, so "?view=constructor" or "?sort=toString" would pass.
 */
function isKeyOf<K extends string>(record: Record<K, unknown>, value: string | null): value is K {
  return value !== null && Object.hasOwn(record, value)
}

export function parseListQuery(params: URLSearchParams): ListQuery {
  const view = params.get('view')
  const status = params.get('status')
  const companyId = Number(params.get('company'))
  const sort = params.get('sort')
  const cue = params.get('cue')
  const page = Number(params.get('page'))

  // Unknown values (an old bookmark, a typo, a crafted link) fall back to the defaults instead of failing
  const parsedView = isKeyOf(LIST_VIEWS, view) ? view : DEFAULT_QUERY.view
  return {
    view: parsedView,
    status: RECRUITMENT_STATUSES.includes(status as RecruitmentStatus) ? status as RecruitmentStatus : undefined,
    companyId: Number.isInteger(companyId) && companyId > 0 ? companyId : undefined,
    q: params.get('q') ?? '',
    sort: isKeyOf(LIST_SORTS, sort) ? sort : DEFAULT_QUERY.sort,
    // Quick filters belong to the Active tab only
    cue: isKeyOf(LIST_CUES, cue) && parsedView === 'active' ? cue : undefined,
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
  }
}

export function toSearchParams(query: ListQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.view !== DEFAULT_QUERY.view) params.set('view', query.view)
  if (query.status) params.set('status', query.status)
  if (query.companyId) params.set('company', String(query.companyId))
  if (query.q.trim()) params.set('q', query.q.trim())
  if (query.sort !== DEFAULT_QUERY.sort) params.set('sort', query.sort)
  if (query.cue && query.view === 'active') params.set('cue', query.cue)
  if (query.page > 0) params.set('page', String(query.page + 1))
  return params
}

/** The API parameters; a quick filter needs the thresholds, so call it only once they are loaded. */
export function toApiParams(query: ListQuery, settings: Settings | null): ApplicationListParams {
  return {
    ...LIST_VIEWS[query.view].params,
    staleDays: query.cue === 'stale' ? settings?.staleDays : undefined,
    deadlineWithinDays: query.cue === 'deadline' ? settings?.deadlineDays : undefined,
    // "Deadline soon" is about offers not applied to yet; a status picked by hand still wins
    status: query.status ? [query.status] : query.cue === 'deadline' ? ['FOUND'] : undefined,
    companyId: query.companyId,
    q: query.q.trim() || undefined,
    sort: [LIST_SORTS[query.sort].param],
    page: query.page,
    size: PAGE_SIZE,
  }
}

/** Search, status, company or a quick filter narrow the list within the current tab. */
export function hasFilters(query: ListQuery): boolean {
  return Boolean(query.q.trim() || query.status || query.companyId || query.cue)
}

/** The changes that remove every filter but keep the tab and the sort order. */
export const CLEARED_FILTERS: Partial<ListQuery> = { q: '', status: undefined, companyId: undefined, cue: undefined }
