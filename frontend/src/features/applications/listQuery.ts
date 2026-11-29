import { RECRUITMENT_STATUSES } from '../../shared/status/status'
import type { ApplicationListParams } from './applicationApi'
import type { RecruitmentStatus } from './applicationTypes'

/**
 * The state of the application list, kept in the URL query string so back navigation, reload and shared links
 * restore the same view. Defaults are left out of the URL, so the plain /applications stays clean.
 */

export type ListView = 'active' | 'closed' | 'archived' | 'all'
export type ListSort = 'activity' | 'found' | 'deadline'

export interface ListQuery {
  view: ListView
  status?: RecruitmentStatus
  companyId?: number
  q: string
  sort: ListSort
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

const DEFAULT_QUERY: ListQuery = { view: 'active', q: '', sort: 'activity', page: 0 }

export function parseListQuery(params: URLSearchParams): ListQuery {
  const view = params.get('view')
  const status = params.get('status')
  const companyId = Number(params.get('company'))
  const sort = params.get('sort')
  const page = Number(params.get('page'))

  // Unknown values (an old bookmark, a typo) fall back to the defaults instead of failing
  return {
    view: view && view in LIST_VIEWS ? view as ListView : DEFAULT_QUERY.view,
    status: RECRUITMENT_STATUSES.includes(status as RecruitmentStatus) ? status as RecruitmentStatus : undefined,
    companyId: Number.isInteger(companyId) && companyId > 0 ? companyId : undefined,
    q: params.get('q') ?? '',
    sort: sort && sort in LIST_SORTS ? sort as ListSort : DEFAULT_QUERY.sort,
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
  if (query.page > 0) params.set('page', String(query.page + 1))
  return params
}

export function toApiParams(query: ListQuery): ApplicationListParams {
  return {
    ...LIST_VIEWS[query.view].params,
    status: query.status ? [query.status] : undefined,
    companyId: query.companyId,
    q: query.q.trim() || undefined,
    sort: [LIST_SORTS[query.sort].param],
    page: query.page,
    size: PAGE_SIZE,
  }
}

/** Search, status or company narrow the list within the current tab. */
export function hasFilters(query: ListQuery): boolean {
  return Boolean(query.q.trim() || query.status || query.companyId)
}
