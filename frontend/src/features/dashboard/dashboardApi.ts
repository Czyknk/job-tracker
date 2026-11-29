import { apiFetch } from '../../shared/api/http'
import type { DashboardResponse } from './dashboardTypes'

/** Everything the Today view shows, in one request. */
export function getDashboard(accessToken: string): Promise<DashboardResponse> {
  return apiFetch<DashboardResponse>('/dashboard', {}, accessToken)
}
