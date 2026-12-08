import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fieldErrors, problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { useAuth } from '../../auth/useAuth'
import { createCompany, getCompany, updateCompany } from '../companyApi'
import type { CompanyRequest, CompanyResponse } from '../companyTypes'
import { CompanyForm } from '../components/CompanyForm'

export function CompanyFormPage() {
  const { companyId } = useParams()
  const isEdit = companyId !== undefined
  const numericCompanyId = Number(companyId)
  const { accessToken, canWrite } = useAuth()
  const navigate = useNavigate()
  const [company, setCompany] = useState<CompanyResponse | undefined>()
  const [loading, setLoading] = useState(isEdit)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldMessages, setFieldMessages] = useState<Record<string, string>>({})
  const invalidCompanyId = isEdit && !Number.isInteger(numericCompanyId)

  useEffect(() => {
    if (!isEdit || !accessToken) return
    if (invalidCompanyId) return

    let active = true
    getCompany(numericCompanyId, accessToken)
      .then((result) => {
        if (active) setCompany(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(problemMessage(requestError, 'Unable to load the company.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, invalidCompanyId, isEdit, numericCompanyId])

  async function handleSubmit(request: CompanyRequest) {
    if (!accessToken) return

    setSubmitting(true)
    setError('')
    setFieldMessages({})

    try {
      const saved = isEdit
        ? await updateCompany(numericCompanyId, request, accessToken)
        : await createCompany(request, accessToken)
      navigate(`/companies/${saved.id}`)
    } catch (requestError) {
      const fields = fieldErrors(requestError)
      setFieldMessages(fields)
      // The validation problem's own detail ("Request validation failed") says nothing the fields do not
      setError(Object.keys(fields).length > 0
        ? 'Some fields need correcting.'
        : problemMessage(requestError, 'Unable to save the company.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!canWrite) {
    return (
      <section className="content-card">
        <PageHeader title="Editing is unavailable" />
        <p>DEMO accounts can view companies but cannot create or modify them.</p>
        <Link className="button-secondary" to="/companies">Back to companies</Link>
      </section>
    )
  }

  if (invalidCompanyId) {
    return (
      <section className="content-card">
        <PageHeader title="Invalid company" />
        <p>The company id in the address is not a valid number.</p>
        <Link className="button-secondary" to="/companies">Back to companies</Link>
      </section>
    )
  }

  return (
    <section className="content-card">
      <PageHeader title={isEdit ? 'Edit company' : 'Add company'} />

      {loading
        ? <p>Loading company...</p>
        : (
          <CompanyForm
            company={company}
            submitting={submitting}
            error={error}
            fieldErrors={fieldMessages}
            onSubmit={handleSubmit}
            onCancel={() => navigate(isEdit ? `/companies/${numericCompanyId}` : '/companies')}
            readOnly={false}
          />
        )}
    </section>
  )
}
