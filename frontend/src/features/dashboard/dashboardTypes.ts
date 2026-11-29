import type { Schemas } from '../../shared/api/schemas'

export type DashboardResponse = Schemas['DashboardResponse']
export type AttentionItem = Schemas['AttentionItem']
export type AttentionReason = AttentionItem['reason']
export type RecentActivityItem = Schemas['RecentActivityItem']
