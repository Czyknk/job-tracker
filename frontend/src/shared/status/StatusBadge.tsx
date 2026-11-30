import { STATUS_META, type RecruitmentStatus } from './status'
import styles from './StatusBadge.module.css'
import { StatusIcon } from './StatusIcon'

/** Status chip: icon and label in the colour of its phase (or of the outcome, once the process is closed). */
export function StatusBadge({ status }: { status: RecruitmentStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={styles.badge} data-status-color={meta.color}>
      <StatusIcon status={status} size={13} />
      {meta.label}
    </span>
  )
}
