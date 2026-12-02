import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { relativeTime } from '../../../shared/dates'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import list from '../../../shared/ui/RowList.module.css'
import { listApplications } from '../../applications/applicationApi'
import type { ApplicationListItem } from '../../applications/applicationTypes'
import { useAuth } from '../../auth/useAuth'
import { listContacts } from '../../contacts/contactApi'
import type { ContactResponse } from '../../contacts/contactTypes'
import { newContactLink } from '../../contacts/newContactLink'
import styles from './CompanyRelatedSections.module.css'

/** How many applications the company page lists; the rest are one link away, in the filtered list. */
const APPLICATIONS_SHOWN = 10

type Loader<T> = (accessToken: string) => Promise<T>

/**
 * Loads one list for a section; each section loads on its own, so a failing one leaves the rest of the page. The
 * loader must be stable (useCallback): a new one means a new request, and the old answer is no longer shown.
 */
function useSectionData<T>(load: Loader<T>) {
  const { accessToken } = useAuth()
  const [state, setState] = useState<{ load?: Loader<T>, data?: T, error?: string }>({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!accessToken) return
    let active = true
    load(accessToken)
      .then((data) => {
        if (active) setState({ load, data })
      })
      .catch((requestError: unknown) => {
        if (active) setState({ load, error: problemMessage(requestError, 'Unable to load this list.') })
      })
    return () => {
      active = false
    }
  }, [accessToken, load, attempt])

  const current = state.load === load ? state : {}
  return { data: current.data, error: current.error, retry: () => setAttempt((value) => value + 1) }
}

function RelatedSection({ id, title, count, aside, children }: {
  id: string
  title: string
  count?: number
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.header}>
        <h2 id={id}>
          {title} {count !== undefined && count > 0 && <span className={styles.count}>{count}</span>}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** The company's applications, archived ones included, the most recently changed first. */
export function CompanyApplications({ companyId }: { companyId: number }) {
  const load = useCallback((accessToken: string) => listApplications(accessToken, {
    companyId,
    archived: 'ALL',
    sort: ['lastStatusChangedAt,desc'],
    size: APPLICATIONS_SHOWN,
  }), [companyId])
  const { data, error, retry } = useSectionData(load)
  const total = data?.totalElements ?? 0

  return (
    <RelatedSection
      id="company-applications"
      title="Applications"
      count={total}
      aside={total > APPLICATIONS_SHOWN && (
        <Link to={`/applications?view=all&company=${companyId}`}>See all {total}</Link>
      )}
    >
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data ? (
        <LoadingState label="Loading the applications" rows={2} />
      ) : data.content.length === 0 ? (
        <p className={styles.empty}>No applications at this company yet.</p>
      ) : (
        <ul className={list.list}>
          {data.content.map((application) => (
            <ApplicationRow key={application.id} application={application} />
          ))}
        </ul>
      )}
    </RelatedSection>
  )
}

function ApplicationRow({ application }: { application: ApplicationListItem }) {
  return (
    <li>
      <Link className={`${list.row} ${list.plain}`} to={`/applications/${application.id}`}>
        <div className={list.main}>
          <span className={list.title}>{application.position}</span>
          <p className={list.meta}>
            {application.location && <span>{application.location}</span>}
            <span>Updated {relativeTime(application.lastStatusChangedAt)}</span>
            {application.archived && <span>Archived</span>}
          </p>
        </div>
        <StatusBadge status={application.currentStatus} />
      </Link>
    </li>
  )
}

function initials(contact: ContactResponse): string {
  return `${contact.firstName[0] ?? ''}${contact.lastName?.[0] ?? ''}`.toUpperCase()
}

/** The people at the company, as on the contacts page. */
export function CompanyContacts({ companyId, canWrite }: { companyId: number, canWrite: boolean }) {
  const load = useCallback((accessToken: string) => listContacts(accessToken, companyId), [companyId])
  const { data, error, retry } = useSectionData(load)

  return (
    <RelatedSection
      id="company-contacts"
      title="Contacts"
      count={data?.length}
      aside={canWrite && (
        <Link to={newContactLink(companyId, `/companies/${companyId}`)}>Add contact</Link>
      )}
    >
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data ? (
        <LoadingState label="Loading the contacts" rows={1} />
      ) : data.length === 0 ? (
        <p className={styles.empty}>No contacts at this company yet.</p>
      ) : (
        <ul className={list.list}>
          {data.map((contact) => (
            <li key={contact.id}>
              <Link className={list.row} to={`/contacts/${contact.id}`}>
                <span className={list.mark} aria-hidden="true">{initials(contact)}</span>
                <div className={list.main}>
                  <span className={list.title}>{contact.firstName} {contact.lastName ?? ''}</span>
                  {contact.position && <p className={list.meta}><span>{contact.position}</span></p>}
                </div>
                {(contact.email || contact.phone) && (
                  <span className={list.side}>{contact.email || contact.phone}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </RelatedSection>
  )
}
