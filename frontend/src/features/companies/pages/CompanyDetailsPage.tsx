import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { isNotFound, problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { FormError } from '../../../shared/ui/FormField'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { ActionMenu } from '../../../shared/ui/ActionMenu'
import { DetailFacts } from '../../../shared/ui/DetailFacts'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import { deleteCompany, getCompany } from '../companyApi'
import { CompanyApplications, CompanyContacts } from '../components/CompanyRelatedSections'
import type { CompanyResponse } from '../companyTypes'

export function CompanyDetailsPage() {
  const { companyId } = useParams()
  const numericCompanyId = Number(companyId)
  const { accessToken, canWrite } = useAuth()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [company, setCompany] = useState<CompanyResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  // loadError: the page could not be loaded; error: deleting failed
  const [loadError, setLoadError] = useState<unknown>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken || !Number.isInteger(numericCompanyId)) return

    let active = true
    getCompany(numericCompanyId, accessToken)
      .then((result) => {
        if (active) setCompany(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setLoadError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, numericCompanyId, reloadKey])

  function retry() {
    setLoadError(null)
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  async function handleDelete() {
    if (!accessToken || !company) return
    // The database deletes the contacts with the company; a company with applications is refused by the server
    const confirmed = await confirm({
      title: `Delete "${company.name}"?`,
      message: 'Its contacts are deleted with it. This cannot be undone.',
      confirmLabel: 'Delete company',
      danger: true,
    })
    if (!confirmed) return

    setDeleting(true)
    setError('')

    try {
      await deleteCompany(company.id, accessToken)
      navigate('/companies')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to delete the company.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="content-card">
      <Link className="back-link" to="/companies">Back to companies</Link>

      {loading && <div className="detail-state"><LoadingState label="Loading company" rows={2} /></div>}
      {loadError != null && (
        <div className="detail-state">
          {isNotFound(loadError) ? (
            <ErrorState title="Company not found" message="It may have been deleted." />
          ) : (
            <ErrorState message={problemMessage(loadError, 'Unable to load the company.')} onRetry={retry} />
          )}
        </div>
      )}
      <FormError message={error} />

      {company && (
        <>
          <PageHeader
            title={company.name}
            actions={canWrite && (
              <>
                <Link className="button-primary" to={`/companies/${company.id}/edit`}>Edit</Link>
                {/* Delete in the "⋯" menu, as on the application page, not as a big button under the content */}
                <ActionMenu
                  label="More actions for this company"
                  actions={[{
                    label: deleting ? 'Deleting…' : 'Delete company',
                    onSelect: () => void handleDelete(),
                    danger: true,
                    disabled: deleting,
                  }]}
                />
              </>
            )}
          />

          <DetailFacts
            editTo={canWrite ? `/companies/${company.id}/edit` : undefined}
            facts={[
              { label: 'Industry', value: company.industry },
              {
                label: 'Website',
                value: company.website
                  && <a href={company.website} target="_blank" rel="noreferrer">{company.website}</a>,
              },
              { label: 'Notes', value: company.notes },
            ]}
          />

          <CompanyApplications companyId={company.id} />
          <CompanyContacts companyId={company.id} canWrite={canWrite} />
        </>
      )}
    </section>
  )
}
