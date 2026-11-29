import { Link } from 'react-router-dom'
import { nextStatusOptions } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { ActionMenu, type MenuAction } from '../../../shared/ui/ActionMenu'
import type { ApplicationResponse, RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'
import styles from './DetailsHeader.module.css'
import { PlannedStep } from './PlannedStep'
import { StageStepper } from './StageStepper'

interface DetailsHeaderProps {
  application: ApplicationResponse
  history: StatusHistoryResponse[]
  canWrite: boolean
  deleting: boolean
  onNextStep: (initialStatus?: RecruitmentStatus) => void
  onToggleArchive: () => void
  onDelete: () => void
  /** After the planned step was edited in place. */
  onApplicationChange: (application: ApplicationResponse) => void
}

/**
 * Position, company and status with the main action (Mark as applied in FOUND, otherwise Next step), Edit, and the
 * rarer actions in a "⋯" menu. Below it, the phase stepper and the planned step (visible on every tab).
 */
export function DetailsHeader({
  application,
  history,
  canWrite,
  deleting,
  onNextStep,
  onToggleArchive,
  onDelete,
  onApplicationChange,
}: DetailsHeaderProps) {
  const canMoveOn = nextStatusOptions(application.currentStatus).length > 0
  const found = application.currentStatus === 'FOUND'

  const menuActions: MenuAction[] = [
    // In FOUND the main button applies, so the general Next step (e.g. straight to Rejected) goes here
    ...(found && canMoveOn ? [{ label: 'Next step…', onSelect: () => onNextStep() }] : []),
    { label: application.archived ? 'Restore from archive' : 'Archive', onSelect: onToggleArchive },
    { label: deleting ? 'Deleting…' : 'Delete application', onSelect: onDelete, danger: true, disabled: deleting },
  ]

  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <div className={styles.titles}>
          <Link className={styles.company} to={`/companies/${application.companyId}`}>
            {application.companyName}
          </Link>
          <h1 className={styles.position}>{application.position}</h1>
          <div className={styles.badges}>
            <StatusBadge status={application.currentStatus} />
            {application.archived && <span className="status-badge status-archived">Archived</span>}
          </div>
        </div>

        {canWrite && (
          <div className={styles.actions}>
            {found ? (
              <button type="button" className="button-primary" onClick={() => onNextStep('APPLIED')}>
                Mark as applied
              </button>
            ) : canMoveOn && (
              <button type="button" className="button-primary" onClick={() => onNextStep()}>
                Next step
              </button>
            )}
            <Link className="button-secondary" to={`/applications/${application.id}/edit`}>
              Edit
            </Link>
            <ActionMenu label="More actions for this application" actions={menuActions} />
          </div>
        )}
      </div>

      <StageStepper currentStatus={application.currentStatus} history={history} />
      <PlannedStep application={application} canWrite={canWrite} onSaved={onApplicationChange} />
    </header>
  )
}
