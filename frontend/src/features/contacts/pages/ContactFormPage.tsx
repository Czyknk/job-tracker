import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { fieldErrors, problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { useAuth } from '../../auth/useAuth'
import { listCompanies } from '../../companies/companyApi'
import type { CompanyResponse } from '../../companies/companyTypes'
import { createContact, getContact, updateContact } from '../contactApi'
import type { ContactRequest, ContactResponse } from '../contactTypes'
import { ContactForm } from '../components/ContactForm'
import { safeReturnTo } from '../newContactLink'

export function ContactFormPage() {
  const { contactId } = useParams()
  const [searchParams] = useSearchParams()
  // Opened from a company or an application: that company is chosen, and saving or cancelling goes back there
  const presetCompanyId = Number(searchParams.get('company')) || undefined
  const returnTo = safeReturnTo(searchParams.get('returnTo'))
  const isEdit = contactId !== undefined
  const numericContactId = Number(contactId)
  const invalidId = isEdit && !Number.isInteger(numericContactId)
  const { accessToken, canWrite } = useAuth()
  const navigate = useNavigate()
  const [contact, setContact] = useState<ContactResponse | undefined>()
  const [companies, setCompanies] = useState<CompanyResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldMessages, setFieldMessages] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!accessToken || invalidId) return

    let active = true
    const contactRequest = isEdit
      ? getContact(numericContactId, accessToken)
      : Promise.resolve<ContactResponse | undefined>(undefined)

    Promise.all([listCompanies(accessToken), contactRequest])
      .then(([companyResult, contactResult]) => {
        if (!active) return
        setCompanies(companyResult)
        setContact(contactResult)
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
  }, [accessToken, invalidId, isEdit, numericContactId])

  async function handleSubmit(request: ContactRequest) {
    if (!accessToken) return
    setSubmitting(true)
    setError('')
    setFieldMessages({})

    try {
      const saved = isEdit
        ? await updateContact(numericContactId, request, accessToken)
        : await createContact(request, accessToken)
      navigate(returnTo ?? `/contacts/${saved.id}`)
    } catch (requestError) {
      const fields = fieldErrors(requestError)
      setFieldMessages(fields)
      // The validation problem's own detail ("Request validation failed") says nothing the fields do not
      setError(Object.keys(fields).length > 0
        ? 'Some fields need correcting.'
        : problemMessage(requestError, 'Unable to save the contact.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!canWrite) {
    return (
      <section className="content-card">
        <PageHeader title="Editing is unavailable" />
        <Link className="button-secondary" to="/contacts">Back to contacts</Link>
      </section>
    )
  }

  if (invalidId) {
    return (
      <section className="content-card">
        <h1>Invalid contact</h1>
        <Link className="button-secondary" to="/contacts">Back to contacts</Link>
      </section>
    )
  }

  return (
    <section className="content-card">
      <PageHeader title={isEdit ? 'Edit contact' : 'Add contact'} />
      {loading
        ? <p>Loading form...</p>
        : companies.length === 0
          ? <p>Create at least one company before adding a contact.</p>
          : (
            <ContactForm
              key={contact?.id ?? 'new'}
              contact={contact}
              companies={companies}
              presetCompanyId={presetCompanyId}
              submitting={submitting}
              error={error}
              fieldErrors={fieldMessages}
              onSubmit={handleSubmit}
              onCancel={() => navigate(returnTo ?? (isEdit ? `/contacts/${numericContactId}` : '/contacts'))}
              readOnly={false}
            />
          )}
    </section>
  )
}
