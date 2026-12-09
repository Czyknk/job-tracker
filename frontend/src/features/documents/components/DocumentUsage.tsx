import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { formatDate } from '../../../shared/dates'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { FormError } from '../../../shared/ui/FormField'
import { useAuth } from '../../auth/useAuth'
import { listDocumentApplications } from '../documentApi'
import { usageSummary } from '../documentFormat'
import type { DocumentApplicationItem, DocumentResponse } from '../documentTypes'
import styles from './DocumentRow.module.css'

/**
 * "Used in 3 applications · last sent 20 Nov" that opens the list of those applications. The list is loaded the
 * first time it is opened.
 */
export function DocumentUsage({ document }: { document: DocumentResponse }) {
  const { accessToken } = useAuth()
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [applications, setApplications] = useState<DocumentApplicationItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (document.applicationCount === 0) {
    return <p className={styles.usageNone}>{usageSummary(document)}</p>
  }

  async function toggle() {
    const opening = !open
    setOpen(opening)
    if (!opening || applications !== null || !accessToken) return
    setLoading(true)
    setError('')
    try {
      setApplications(await listDocumentApplications(document.id, accessToken))
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to load the applications.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.usage}>
      <button
        type="button"
        className={styles.usageToggle}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => void toggle()}
      >
        <span aria-hidden="true" className={styles.caret}>{open ? '▾' : '▸'}</span>
        {usageSummary(document)}
      </button>

      <div id={listId} hidden={!open}>
        {loading && <p className={styles.usageNone}>Loading...</p>}
        <FormError message={error} />
        {applications && (
          <ul className={styles.usageList}>
            {applications.map((application) => (
              <li key={application.id} data-archived={application.archived || undefined}>
                <Link to={`/applications/${application.id}`}>
                  {application.position} · {application.companyName}
                </Link>
                <StatusBadge status={application.currentStatus} />
                <span className={styles.usageDate}>
                  {application.dateApplied ? `sent ${formatDate(application.dateApplied)}` : 'not sent'}
                  {application.archived && ' · archived'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
