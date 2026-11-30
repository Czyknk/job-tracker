import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { toIsoDate } from '../../shared/dates'
import { OPEN_STATUSES } from '../../shared/status/status'
import { API } from '../http'
import { filterApplications, sortRows, type ListRow } from '../listing'
import { startOfLocalDay } from '../rules'
import { db } from '../store'
import { companyName, derived, toListItem } from '../views'

/** The same thresholds the server reads from app.dashboard. */
const SETTINGS: Schemas['SettingsResponse'] = { staleDays: 14, deadlineDays: 7 }
const LIMIT = 10

/** Like DashboardService: the attention lists reuse the list filters, so they follow the same rules. */
function attention(
  reason: Schemas['AttentionItem']['reason'],
  filters: Record<string, string>,
  sort: string[],
): Schemas['AttentionItem'][] {
  const params = new URLSearchParams({ active: 'true', ...filters })
  const rows = sortRows(filterApplications(db().applications, params), sort) as ListRow[]
  return rows.slice(0, LIMIT).map((row) => ({ reason, application: toListItem(row.application) }))
}

export const dashboardHandlers = [
  http.get(`${API}/settings`, () => HttpResponse.json(SETTINGS)),

  http.get(`${API}/dashboard`, () => {
    const data = db()
    const notArchived = data.applications.filter((application) => !application.archived)

    const activeByStatus = Object.fromEntries(OPEN_STATUSES.map((status) => [status, 0])) as Record<string, number>
    for (const application of notArchived) {
      const status = derived(application).currentStatus
      if (status in activeByStatus) activeByStatus[status] += 1
    }

    const needsAttention = [
      // Only offers not applied to yet: a deadline is the last day to apply
      ...attention('DEADLINE_SOON', { deadlineWithinDays: String(SETTINGS.deadlineDays), status: 'FOUND' },
        ['deadline', 'dateFound']),
      ...attention('NO_RESPONSE', { staleDays: String(SETTINGS.staleDays) }, ['lastStatusChangedAt', 'dateFound']),
      ...attention('NOT_APPLIED_YET', { status: 'FOUND' }, ['dateFound', 'createdAt']),
    ]

    // From the start of today, so a step earlier today stays visible for the rest of the day
    const startOfToday = startOfLocalDay(toIsoDate(new Date()))
    const upcoming = notArchived
      .filter((application) => application.nextStepAt && application.nextStepAt >= startOfToday)
      .filter((application) => OPEN_STATUSES.includes(derived(application).currentStatus))
      .sort((a, b) => a.nextStepAt!.localeCompare(b.nextStepAt!) || a.id - b.id)
      .slice(0, LIMIT)
      .map(toListItem)

    const recentActivity = [...data.history]
      .sort((a, b) => b.changedAt.localeCompare(a.changedAt) || b.id - a.id)
      .slice(0, LIMIT)
      .flatMap((entry): Schemas['RecentActivityItem'][] => {
        const application = data.applications.find((item) => item.id === entry.applicationId)
        if (!application) return []
        return [{
          entryId: entry.id,
          applicationId: application.id,
          position: application.position,
          companyName: companyName(application.companyId),
          status: entry.status,
          changedAt: entry.changedAt,
        }]
      })

    const body: Schemas['DashboardResponse'] = { activeByStatus, needsAttention, upcoming, recentActivity }
    return HttpResponse.json(body)
  }),
]
