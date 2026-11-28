import { STATUS_META, type RecruitmentStatus } from './status'

/** Status chip: icon and label, plus a tone for the stylesheet. */
export function StatusBadge({ status }: { status: RecruitmentStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`status-badge status-${status.toLowerCase()}`} data-tone={meta.tone}>
      <span aria-hidden="true">{meta.icon}</span> {meta.label}
    </span>
  )
}
