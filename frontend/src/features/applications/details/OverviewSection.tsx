import { formatDateTime, relativeDays } from '../../../shared/dates'
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_SOURCE_LABELS,
  labelOrDash,
  SALARY_BASIS_LABELS,
  SALARY_PERIOD_LABELS,
  SENIORITY_LABELS,
  WORK_MODE_LABELS,
} from '../../../shared/labels'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import type { ApplicationResponse } from '../applicationTypes'

/** The status, the planned next step and the offer data. */
export function OverviewSection({ application }: { application: ApplicationResponse }) {
  return (
    <>
      <StatusBadge status={application.currentStatus} />

      <p className="next-step-summary">
        <strong>Next step:</strong>
        {application.nextStepAt || application.nextStepNote ? (
          <>
            {application.nextStepNote && <span>{application.nextStepNote}</span>}
            {application.nextStepAt && (
              <time dateTime={application.nextStepAt}>
                {formatDateTime(application.nextStepAt)}{' '}
                <span className="muted">({relativeDays(application.nextStepAt)})</span>
              </time>
            )}
          </>
        ) : (
          <span className="muted">None planned</span>
        )}
      </p>

      <dl className="company-details application-details">
        <div><dt>Source</dt><dd>{JOB_SOURCE_LABELS[application.source]}</dd></div>
        <div><dt>Location</dt><dd>{application.location || '-'}</dd></div>
        <div><dt>Work mode</dt><dd>{labelOrDash(WORK_MODE_LABELS, application.workMode)}</dd></div>
        <div><dt>Employment</dt><dd>{labelOrDash(EMPLOYMENT_TYPE_LABELS, application.employmentType)}</dd></div>
        <div><dt>Seniority</dt><dd>{labelOrDash(SENIORITY_LABELS, application.seniorityLevel)}</dd></div>
        <div>
          <dt>Offer URL</dt>
          <dd>
            {application.offerUrl
              ? <a href={application.offerUrl} target="_blank" rel="noreferrer">{application.offerUrl}</a>
              : '-'}
          </dd>
        </div>
        <div><dt>Date found</dt><dd>{application.dateFound}</dd></div>
        <div><dt>Date applied</dt><dd>{application.dateApplied || '-'}</dd></div>
        <div><dt>Deadline</dt><dd>{application.deadline || '-'}</dd></div>
        <div>
          <dt>Salary</dt>
          <dd>
            {application.salary
              ? `${application.salary.min ?? '-'} - ${application.salary.max ?? '-'} ${application.salary.currency ?? ''} ${application.salary.period ? SALARY_PERIOD_LABELS[application.salary.period] : ''} ${application.salary.basis ? SALARY_BASIS_LABELS[application.salary.basis] : ''}`
              : '-'}
          </dd>
        </div>
        <div><dt>Description</dt><dd>{application.rawDescription || '-'}</dd></div>
      </dl>
    </>
  )
}
