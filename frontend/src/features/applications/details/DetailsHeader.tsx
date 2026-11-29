import { Link } from 'react-router-dom'
import { nextStatusOptions } from '../../../shared/status/status'
import type { ApplicationResponse, RecruitmentStatus } from '../applicationTypes'

interface DetailsHeaderProps {
  application: ApplicationResponse
  canWrite: boolean
  onNextStep: (initialStatus?: RecruitmentStatus) => void
}

/** Position and company, with the main actions: Edit, Next step and (in FOUND) Mark as applied. */
export function DetailsHeader({ application, canWrite, onNextStep }: DetailsHeaderProps) {
  return (
    <div className="page-header detail-header">
      <div>
        <p className="eyebrow">{application.companyName}</p>
        <h1>{application.position}</h1>
      </div>
      {canWrite && (
        <div className="header-actions">
          <Link className="button-secondary" to={`/applications/${application.id}/edit`}>
            Edit
          </Link>
          {nextStatusOptions(application.currentStatus).length > 0 && (
            <button
              type="button"
              // In FOUND, applying is the usual next step and gets the main button
              className={application.currentStatus === 'FOUND' ? 'button-secondary' : 'button-primary'}
              onClick={() => onNextStep()}
            >
              Next step
            </button>
          )}
          {application.currentStatus === 'FOUND' && (
            <button type="button" className="button-primary" onClick={() => onNextStep('APPLIED')}>
              Mark as applied
            </button>
          )}
        </div>
      )}
    </div>
  )
}
