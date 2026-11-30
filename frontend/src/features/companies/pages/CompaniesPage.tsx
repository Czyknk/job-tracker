import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import list from '../../../shared/ui/RowList.module.css'
import { useAuth } from '../../auth/useAuth'
import { listCompanies } from '../companyApi'
import type { CompanyResponse } from '../companyTypes'

/** "acme.com" from a full website address; the address itself if it cannot be read. */
function hostOf(url: string): string {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function CompaniesPage() {
  const { accessToken, canWrite } = useAuth()
  const [companies, setCompanies] = useState<CompanyResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken) return

    let active = true
    listCompanies(accessToken)
      .then((result) => {
        if (!active) return
        setCompanies(result)
        setError('')
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(problemMessage(requestError, 'Unable to load companies.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, reloadKey])

  function retry() {
    setError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  return (
    <section className="content-card">
      <PageHeader
        title="Companies"
        actions={canWrite && (
          <Link className="button-primary" to="/companies/new">
            Add company
          </Link>
        )}
      />

      {loading ? (
        <LoadingState label="Loading companies" />
      ) : error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : companies.length === 0 ? (
        <EmptyState
          title="No companies yet"
          message="Companies are added here or while adding an application."
          action={canWrite && <Link className="button-primary" to="/companies/new">Add company</Link>}
        />
      ) : (
        <ul className={list.list}>
          {companies.map((company) => (
            <li key={company.id}>
              <Link className={`${list.row} ${list.plain}`} to={`/companies/${company.id}`}>
                <div className={list.main}>
                  <span className={list.title}>{company.name}</span>
                  {company.industry && <p className={list.meta}>{company.industry}</p>}
                </div>
                {company.website && <span className={list.side}>{hostOf(company.website)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
