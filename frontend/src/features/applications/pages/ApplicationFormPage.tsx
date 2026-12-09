import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { fieldErrors, isStaleVersion, problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { ConflictNotice } from '../../../shared/ui/ConflictNotice'
import { FormError } from '../../../shared/ui/FormField'
import { useAuth } from '../../auth/useAuth'
import {
  createApplication,
  getApplication,
  updateApplication,
} from '../applicationApi'
import type { ApplicationFormValues, ApplicationPrefill, ApplicationResponse } from '../applicationTypes'
import { ApplicationForm } from '../components/ApplicationForm'

export function ApplicationFormPage() {
  const { applicationId } = useParams()
  const isEdit = applicationId !== undefined
  const numericApplicationId = Number(applicationId)
  const invalidId = isEdit && !Number.isInteger(numericApplicationId)
  const { accessToken, canWrite } = useAuth()
  const navigate = useNavigate()
  // Values typed in quick add before choosing "More fields"
  const prefill = (useLocation().state as { prefill?: ApplicationPrefill } | null)?.prefill
  const [application, setApplication] = useState<ApplicationResponse | undefined>()
  const [loading, setLoading] = useState(isEdit)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldMessages, setFieldMessages] = useState<Record<string, string>>({})
  const [conflict, setConflict] = useState(false)
  const [reloading, setReloading] = useState(false)
  // Part of the form's key: "Reload" always remounts the form, even if the version did not change
  const [formRevision, setFormRevision] = useState(0)

  // Only editing loads anything: the company field searches companies by itself
  useEffect(() => {
    if (!accessToken || invalidId || !isEdit) return

    let active = true
    getApplication(numericApplicationId, accessToken)
      .then((result) => {
        if (active) setApplication(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(problemMessage(requestError, 'Unable to load form data.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, invalidId, isEdit, numericApplicationId])

  async function handleSubmit(values: ApplicationFormValues) {
    if (!accessToken) return

    setSubmitting(true)
    setError('')
    setConflict(false)
    setFieldMessages({})

    try {
      const { companyId } = values
      // The form offers a new company name only when adding; an update needs an existing company
      if (isEdit && companyId === undefined) throw new Error('Pick an existing company from the list.')
      const saved = isEdit && companyId !== undefined
        ? await updateApplication(numericApplicationId, { ...values, companyId }, accessToken)
        : await createApplication(values, accessToken)
      navigate(`/applications/${saved.id}`)
    } catch (requestError) {
      // Only an outdated version is solved by reloading; other conflicts (business rules) keep the edits
      if (isStaleVersion(requestError)) {
        setConflict(true)
      } else {
        const fields = fieldErrors(requestError)
        setFieldMessages(fields)
        // The validation problem's own detail ("Request validation failed") says nothing the fields do not
        setError(Object.keys(fields).length > 0
          ? 'Some fields need correcting.'
          : problemMessage(
            requestError,
            requestError instanceof Error ? requestError.message : 'Unable to save the application.',
          ))
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleReload() {
    if (!accessToken) return
    setReloading(true)
    try {
      setApplication(await getApplication(numericApplicationId, accessToken))
      setFormRevision((current) => current + 1)
      setConflict(false)
      setError('')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to reload the application.'))
    } finally {
      setReloading(false)
    }
  }

  if (!canWrite) {
    return (
      <section className="content-card">
        <PageHeader title="Editing is unavailable" />
        <p>DEMO accounts can view applications but cannot create or modify them.</p>
        <Link className="button-secondary" to="/applications">Back to applications</Link>
      </section>
    )
  }

  if (invalidId) {
    return (
      <section className="content-card">
        <h1>Invalid application</h1>
        <Link className="button-secondary" to="/applications">Back to applications</Link>
      </section>
    )
  }

  return (
    <section className="content-card">
      <PageHeader title={isEdit ? 'Edit application' : 'Add application'} />

      {conflict && (
        <ConflictNotice subject="This application" reloading={reloading} onReload={() => void handleReload()} />
      )}

      {loading
        ? <p>Loading form...</p>
        : isEdit && !application
          ? <FormError message={error} />
          : (
            <ApplicationForm
              key={application ? `${application.id}-${application.version}-${formRevision}` : 'new'}
              application={application}
              prefill={isEdit ? undefined : prefill}
              submitting={submitting}
              error={error}
              fieldErrors={fieldMessages}
              onSubmit={handleSubmit}
              onCancel={() => navigate(isEdit
                ? `/applications/${numericApplicationId}`
                : '/applications')}
              readOnly={false}
            />
          )}
    </section>
  )
}
