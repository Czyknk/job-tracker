import { toIsoDate } from '../shared/dates'
import { STATUS_META, type RecruitmentStatus } from '../shared/status/status'
import type { DemoHistoryEntry } from './store'

/*
 * The backend's status history rules, simplified for the demo. The history is the source of truth; the current
 * status and the dates found and applied are read from it. Dates use the visitor's time zone (the real server uses
 * app.timezone).
 */

/** FOUND always comes first; the rest by time, then by id (the order entries were added). */
export function sortHistory(entries: DemoHistoryEntry[]): DemoHistoryEntry[] {
  return [...entries].sort((a, b) => {
    if (a.status === 'FOUND' && b.status !== 'FOUND') return -1
    if (b.status === 'FOUND' && a.status !== 'FOUND') return 1
    return a.changedAt.localeCompare(b.changedAt) || a.id - b.id
  })
}

/** The latest stage after FOUND is the current status; FOUND when there is none yet. */
export function currentStatus(sorted: DemoHistoryEntry[]): RecruitmentStatus {
  return sorted.at(-1)?.status ?? 'FOUND'
}

/** The latest change of any entry: how long the application has waited. */
export function lastStatusChangedAt(sorted: DemoHistoryEntry[]): string {
  return sorted.reduce((latest, entry) => (entry.changedAt > latest ? entry.changedAt : latest), sorted[0].changedAt)
}

/** A local date ("2026-11-28") of an instant. */
export function localDate(instant: string): string {
  return toIsoDate(new Date(instant))
}

/** The start of a local day as an instant, which is how a date typed by the user enters the history. */
export function startOfLocalDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toISOString()
}

export function dateFound(sorted: DemoHistoryEntry[]): string {
  return localDate(sorted[0].changedAt)
}

export function dateApplied(sorted: DemoHistoryEntry[]): string | null {
  const applied = sorted.find((entry) => entry.status === 'APPLIED')
  return applied ? localDate(applied.changedAt) : null
}

/** ACCEPTED, REJECTED and WITHDRAWN end the process; GHOSTED does not (a late reply can still move it on). */
export function isTerminal(status: RecruitmentStatus): boolean {
  return STATUS_META[status].final
}

/** Closed for the "active" filter: a terminal status or GHOSTED. */
export function isClosed(status: RecruitmentStatus): boolean {
  return STATUS_META[status].closed
}

/**
 * What the backend refuses in a timeline, as the message it sends, or null when the timeline is valid.
 * Checked on the changed timeline before anything is saved.
 */
export function timelineProblem(sorted: DemoHistoryEntry[]): string | null {
  if (sorted[0]?.status !== 'FOUND') return 'The history must start with FOUND'
  if (sorted.filter((entry) => entry.status === 'FOUND').length > 1) return 'The history can have only one FOUND entry'
  const terminalIndex = sorted.findIndex((entry) => isTerminal(entry.status))
  if (terminalIndex !== -1 && terminalIndex !== sorted.length - 1) {
    return `${STATUS_META[sorted[terminalIndex].status].label} ends the process, so it must be the last entry`
  }
  const applied = dateApplied(sorted)
  if (applied && applied < dateFound(sorted)) return 'The application cannot be sent before it was found'
  return null
}
