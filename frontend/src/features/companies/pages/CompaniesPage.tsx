import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useAuth } from '../../auth/useAuth'
import { listCompanies } from '../companyApi'
import type { CompanyResponse } from '../companyTypes'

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
      <div className="page-header">
        <div>
          <p className="eyebrow">Companies</p>
          <h1>Company directory</h1>
        </div>
        {canWrite && (
          <Link className="button-primary" to="/companies/new">
            Add company
          </Link>
        )}
      </div>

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
        <div className="company-list">
          {companies.map((company) => (
            <Link
              className="company-row"
              key={company.id}
              to={`/companies/${company.id}`}
            >
              <div>
                <strong>{company.name}</strong>
                {company.industry && <span>{company.industry}</span>}
              </div>
              <span aria-hidden="true">View</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
