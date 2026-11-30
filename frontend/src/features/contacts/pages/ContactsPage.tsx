import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import list from '../../../shared/ui/RowList.module.css'
import { useAuth } from '../../auth/useAuth'
import { listCompanies } from '../../companies/companyApi'
import type { CompanyResponse } from '../../companies/companyTypes'
import { listContacts } from '../contactApi'
import type { ContactResponse } from '../contactTypes'
import styles from './ContactsPage.module.css'

/** "AN" for Anna Nowak: a quiet mark in front of each person. */
function initials(contact: ContactResponse): string {
  return `${contact.firstName[0] ?? ''}${contact.lastName?.[0] ?? ''}`.toUpperCase()
}

export function ContactsPage() {
  const { accessToken, canWrite } = useAuth()
  const [contacts, setContacts] = useState<ContactResponse[]>([])
  const [companies, setCompanies] = useState<CompanyResponse[]>([])
  const [companyId, setCompanyId] = useState<number | ''>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken) return

    let active = true
    Promise.all([
      listCompanies(accessToken),
      listContacts(accessToken, companyId || undefined),
    ])
      .then(([companyResult, contactResult]) => {
        if (!active) return
        setCompanies(companyResult)
        setContacts(contactResult)
        setError('')
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(problemMessage(requestError, 'Unable to load contacts.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, companyId, reloadKey])

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  return (
    <section className="content-card">
      <PageHeader
        title="Contacts"
        description="Recruiters and interviewers, linked to the stages they took part in."
        actions={canWrite && (
          <Link className="button-primary" to="/contacts/new">Add contact</Link>
        )}
      />

      <div className={styles.filters}>
        <label>
          Company
          <select
            value={companyId}
            onChange={(event) => setCompanyId(event.target.value ? Number(event.target.value) : '')}
          >
            <option value="">All companies</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingState label="Loading contacts" />
      ) : error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : contacts.length === 0 ? (
        companyId ? (
          <EmptyState
            title="No contacts at this company"
            action={(
              <button type="button" className="button-secondary" onClick={() => setCompanyId('')}>
                Show all contacts
              </button>
            )}
          />
        ) : (
          <EmptyState
            title="No contacts yet"
            message="Recruiters and interviewers you add here can be linked to status changes."
            action={canWrite && <Link className="button-primary" to="/contacts/new">Add contact</Link>}
          />
        )
      ) : (
        <ul className={list.list}>
          {contacts.map((contact) => (
            <li key={contact.id}>
              <Link className={list.row} to={`/contacts/${contact.id}`}>
                <span className={list.mark} aria-hidden="true">{initials(contact)}</span>
                <div className={list.main}>
                  <span className={list.title}>{contact.firstName} {contact.lastName ?? ''}</span>
                  <p className={list.meta}>
                    {contact.position && <span>{contact.position}</span>}
                    <span>{contact.companyName}</span>
                  </p>
                </div>
                {(contact.email || contact.phone) && (
                  <span className={list.side}>{contact.email || contact.phone}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
