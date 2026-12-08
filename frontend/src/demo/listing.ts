import type { Schemas } from '../shared/api/schemas'
import { toIsoDate } from '../shared/dates'
import { OPEN_STATUSES } from '../shared/status/status'
import { isClosed, startOfLocalDay } from './rules'
import type { DemoApplication } from './store'
import { companyName, derived } from './views'

type ListItem = Schemas['JobApplicationListItem']
type RecruitmentStatus = ListItem['currentStatus']

/** One application with the values filters and sorting look at. */
interface Row {
  application: DemoApplication
  status: RecruitmentStatus
  dateFound: string
  dateApplied: string | null
  lastStatusChangedAt: string
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return toIsoDate(new Date(year, month - 1, day + days))
}

/**
 * The list filters of GET /api/applications, with the backend's semantics: every given parameter must match;
 * without `archived` and `active`, archived applications are hidden.
 */
export function filterApplications(applications: DemoApplication[], params: URLSearchParams): Row[] {
  const today = toIsoDate(new Date())
  const rows: Row[] = applications.map((application) => ({ application, ...derivedFor(application) }))

  const statuses = params.getAll('status') as RecruitmentStatus[]
  const number = (name: string) => (params.has(name) ? Number(params.get(name)) : null)
  const text = (name: string) => params.get(name) || null
  const companyId = number('companyId')
  const staleDays = number('staleDays')
  const deadlineWithinDays = number('deadlineWithinDays')
  const active = params.has('active') ? params.get('active') === 'true' : null
  const archiveScope = params.get('archived') ?? (active === null ? 'ACTIVE' : 'ALL')
  const terms = (params.get('q') ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  // Stale: the last change happened on or before (today - N), by calendar day
  const staleCutoff = staleDays !== null ? startOfLocalDay(addDays(today, -(staleDays - 1))) : null

  return rows.filter(({ application: a, status, dateFound, lastStatusChangedAt }) => {
    if (statuses.length > 0 && !statuses.includes(status)) return false
    if (companyId !== null && a.companyId !== companyId) return false
    if (text('source') && a.source !== text('source')) return false
    if (text('workMode') && a.workMode !== text('workMode')) return false
    if (text('employmentType') && a.employmentType !== text('employmentType')) return false
    if (text('seniorityLevel') && a.seniorityLevel !== text('seniorityLevel')) return false
    if (text('foundFrom') && dateFound < text('foundFrom')!) return false
    if (text('foundTo') && dateFound > text('foundTo')!) return false
    if (text('deadlineBefore') && !(a.deadline && a.deadline <= text('deadlineBefore')!)) return false
    if (archiveScope === 'ACTIVE' && a.archived) return false
    if (archiveScope === 'ARCHIVED' && !a.archived) return false
    if (active === true && (a.archived || isClosed(status))) return false
    if (active === false && !(a.archived || isClosed(status))) return false
    if (staleCutoff !== null) {
      const waiting = OPEN_STATUSES.includes(status) && status !== 'FOUND'
      if (a.archived || !waiting || lastStatusChangedAt >= staleCutoff) return false
    }
    if (deadlineWithinDays !== null) {
      if (!a.deadline || a.deadline < today || a.deadline > addDays(today, deadlineWithinDays)) return false
    }
    if (terms.length > 0) {
      const haystack = [a.position, companyName(a.companyId), a.location, a.rawDescription, a.notes]
        .filter(Boolean).join('\n').toLowerCase()
      if (!terms.every((term) => haystack.includes(term))) return false
    }
    return true
  })
}

function derivedFor(application: DemoApplication) {
  const { currentStatus, dateFound, dateApplied, lastStatusChangedAt } = derived(application)
  return { status: currentStatus, dateFound, dateApplied, lastStatusChangedAt }
}

const SORT_VALUES: Record<string, (row: Row) => string | null> = {
  dateFound: (row) => row.dateFound,
  dateApplied: (row) => row.dateApplied,
  deadline: (row) => row.application.deadline,
  position: (row) => row.application.position.toLowerCase(),
  currentStatus: (row) => row.status,
  createdAt: (row) => row.application.createdAt,
  lastStatusChangedAt: (row) => row.lastStatusChangedAt,
}

/** `sort=field,dir` parameters in order; null counts as the largest value, like PostgreSQL. */
export function sortRows(rows: Row[], sorts: string[]): Row[] | string {
  const orders: { value: (row: Row) => string | null, descending: boolean }[] = []
  for (const sort of sorts) {
    const [field, direction = 'asc'] = sort.split(',')
    // Own keys only: "sort=toString" must be refused like any other unknown property, not found on the prototype
    if (!Object.hasOwn(SORT_VALUES, field)) return `Unsupported sort property: ${field}`
    orders.push({ value: SORT_VALUES[field], descending: direction.toLowerCase() === 'desc' })
  }

  return [...rows].sort((a, b) => {
    for (const { value, descending } of orders) {
      const [x, y] = [value(a), value(b)]
      if (x === y) continue
      const ascending = x === null ? 1 : y === null ? -1 : x < y ? -1 : 1
      return descending ? -ascending : ascending
    }
    // A stable order for equal values: newest first
    return b.application.id - a.application.id
  })
}

export type ListRow = Row
