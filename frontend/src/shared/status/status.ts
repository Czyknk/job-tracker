import type { Schemas } from '../api/schemas'

export type RecruitmentStatus = Schemas['JobApplicationResponse']['currentStatus']

/** Visual tone of a status; the colours belong to the stylesheet, the meaning lives here. */
export type StatusTone = 'neutral' | 'progress' | 'success' | 'danger' | 'muted'

/**
 * The phase of the recruitment a status belongs to. Processes differ in their stages (one has a tech task,
 * another two interviews), but every one goes through these phases, so the UI orients by them and shows the
 * stages only as they happened.
 */
export type StatusPhase = 'found' | 'applied' | 'interviewing' | 'offer' | 'closed'

export interface StatusMeta {
  label: string
  tone: StatusTone
  phase: StatusPhase
  /** Short symbol shown next to the label, so the status never depends on colour alone. */
  icon: string
  /** ACCEPTED, REJECTED, WITHDRAWN and GHOSTED end the process in lists and the dashboard. */
  closed: boolean
  /** ACCEPTED, REJECTED and WITHDRAWN must be the last history entry (GHOSTED can still move on). */
  final: boolean
}

/**
 * The one place that describes recruitment statuses. Typed as a Record, so a status added in the backend breaks
 * the build until it is described here. Key order is the pipeline order.
 */
export const STATUS_META: Record<RecruitmentStatus, StatusMeta> = {
  FOUND: { label: 'Found', tone: 'neutral', phase: 'found', icon: '○', closed: false, final: false },
  APPLIED: { label: 'Applied', tone: 'progress', phase: 'applied', icon: '➚', closed: false, final: false },
  HR_SCREEN: { label: 'HR screen', tone: 'progress', phase: 'interviewing', icon: '☏', closed: false, final: false },
  TECH_TASK: { label: 'Tech task', tone: 'progress', phase: 'interviewing', icon: '✎', closed: false, final: false },
  TECH_INTERVIEW: {
    label: 'Tech interview', tone: 'progress', phase: 'interviewing', icon: '⌘', closed: false, final: false,
  },
  FINAL_INTERVIEW: {
    label: 'Final interview', tone: 'progress', phase: 'interviewing', icon: '◎', closed: false, final: false,
  },
  OFFER_RECEIVED: { label: 'Offer received', tone: 'success', phase: 'offer', icon: '★', closed: false, final: false },
  ACCEPTED: { label: 'Accepted', tone: 'success', phase: 'closed', icon: '✓', closed: true, final: true },
  REJECTED: { label: 'Rejected', tone: 'danger', phase: 'closed', icon: '✕', closed: true, final: true },
  WITHDRAWN: { label: 'Withdrawn', tone: 'muted', phase: 'closed', icon: '↩', closed: true, final: true },
  GHOSTED: { label: 'Ghosted', tone: 'muted', phase: 'closed', icon: '…', closed: true, final: false },
}

/** The phases in order, with their labels. */
export const PHASES: { phase: StatusPhase, label: string }[] = [
  { phase: 'found', label: 'Found' },
  { phase: 'applied', label: 'Applied' },
  { phase: 'interviewing', label: 'Interviewing' },
  { phase: 'offer', label: 'Offer' },
  { phase: 'closed', label: 'Closed' },
]

export function phaseOf(status: RecruitmentStatus): StatusPhase {
  return STATUS_META[status].phase
}

/** Every status in pipeline order. */
export const RECRUITMENT_STATUSES = Object.keys(STATUS_META) as RecruitmentStatus[]

/** Statuses of a process that is still going on (the dashboard's "active"). */
export const OPEN_STATUSES = RECRUITMENT_STATUSES.filter((status) => !STATUS_META[status].closed)

export function statusLabel(status: RecruitmentStatus): string {
  return STATUS_META[status].label
}

export function isFinalStatus(status: RecruitmentStatus): boolean {
  return STATUS_META[status].final
}

/**
 * Statuses the "Next step" action offers after the current one: the later stages of the pipeline (skipping is
 * allowed), then the end states. Going backwards is a history correction, not a next step. GHOSTED can resume at
 * any stage (they may reply after all); a final status offers nothing. The first option is the natural default.
 */
export function nextStatusOptions(current: RecruitmentStatus): RecruitmentStatus[] {
  if (STATUS_META[current].final) return []

  const position = RECRUITMENT_STATUSES.indexOf(current)
  const stages = RECRUITMENT_STATUSES.filter((status) => status !== 'FOUND' && !STATUS_META[status].closed)
  const laterStages = current === 'GHOSTED'
    ? stages
    : stages.filter((status) => RECRUITMENT_STATUSES.indexOf(status) > position)
  const endStates = RECRUITMENT_STATUSES.filter((status) => STATUS_META[status].closed && status !== current)
  return [...laterStages, ...endStates]
}
