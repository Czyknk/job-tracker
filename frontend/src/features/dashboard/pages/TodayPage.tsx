import { Link } from 'react-router-dom'
import { SHELL_LABELS } from '../../../shared/labels'
import { useQuickAdd } from '../../applications/quickAdd/useQuickAdd'
import { useAuth } from '../../auth/useAuth'

// Placeholder until the Today view (GET /api/dashboard) is built
export function TodayPage() {
  const { canWrite } = useAuth()
  const { openQuickAdd } = useQuickAdd()

  return (
    <section className="content-card">
      <div className="page-header">
        <div>
          <p className="eyebrow">{SHELL_LABELS.today}</p>
          <h1>Your job search</h1>
        </div>
        {canWrite && (
          <button type="button" className="button-primary" onClick={openQuickAdd}>
            {SHELL_LABELS.newApplication}
          </button>
        )}
      </div>

      <p className="section-hint">
        Deadlines, upcoming steps and applications waiting for a reply will show up here.
      </p>

      <div className="dashboard-actions" aria-label="Quick navigation">
        <Link className="dashboard-link" to="/applications">
          <strong>{SHELL_LABELS.applications}</strong>
          <span>Review your pipeline</span>
        </Link>
        <Link className="dashboard-link" to="/documents">
          <strong>{SHELL_LABELS.documents}</strong>
          <span>CVs and cover letters</span>
        </Link>
        <Link className="dashboard-link" to="/companies">
          <strong>{SHELL_LABELS.companies}</strong>
          <span>Employers you track</span>
        </Link>
        <Link className="dashboard-link" to="/contacts">
          <strong>{SHELL_LABELS.contacts}</strong>
          <span>Recruiters and interviewers</span>
        </Link>
      </div>
    </section>
  )
}
