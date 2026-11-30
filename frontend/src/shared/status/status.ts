import type { Schemas } from '../api/schemas'

export type RecruitmentStatus = Schemas['JobApplicationResponse']['currentStatus']


/**
 * The phase of the recruitment a status belongs to. Processes differ in their stages (one has a tech task,
 * another two interviews), but every one goes through these phases, so the UI orients by them and shows the
 * stages only as they happened.
 */
export type StatusPhase = 'found' | 'applied' | 'interviewing' | 'offer' | 'closed'

/**
 * The colour of a status (data-status-color, defined in styles/tokens.css): the phase while the process is open,
 * the outcome once it is closed.
 */
export type StatusColor = Exclude<StatusPhase, 'closed'> | 'accepted' | 'rejected' | 'ended'

export interface StatusMeta {
  label: string
  phase: StatusPhase
  color: StatusColor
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
  FOUND: { label: 'Found', phase: 'found', color: 'found', closed: false, final: false },
  APPLIED: { label: 'Applied', phase: 'applied', color: 'applied', closed: false, final: false },
  HR_SCREEN: { label: 'HR screen', phase: 'interviewing', color: 'interviewing', closed: false, final: false },
  TECH_TASK: { label: 'Tech task', phase: 'interviewing', color: 'interviewing', closed: false, final: false },
  TECH_INTERVIEW: {
    label: 'Tech interview', phase: 'interviewing', color: 'interviewing', closed: false, final: false,
  },
  FINAL_INTERVIEW: {
    label: 'Final interview', phase: 'interviewing', color: 'interviewing', closed: false, final: false,
  },
  OFFER_RECEIVED: { label: 'Offer received', phase: 'offer', color: 'offer', closed: false, final: false },
  ACCEPTED: { label: 'Accepted', phase: 'closed', color: 'accepted', closed: true, final: true },
  REJECTED: { label: 'Rejected', phase: 'closed', color: 'rejected', closed: true, final: true },
  WITHDRAWN: { label: 'Withdrawn', phase: 'closed', color: 'ended', closed: true, final: true },
  GHOSTED: { label: 'Ghosted', phase: 'closed', color: 'ended', closed: true, final: false },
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
