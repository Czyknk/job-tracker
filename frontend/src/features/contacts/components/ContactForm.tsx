import { useState, type FormEvent } from 'react'
import { FormError, FormField } from '../../../shared/ui/FormField'
import { refuseBlank } from '../../../shared/ui/refuseBlank'
import { useFieldErrors } from '../../../shared/ui/useFieldErrors'
import type { CompanyResponse } from '../../companies/companyTypes'
import type { ContactRequest, ContactResponse } from '../contactTypes'

interface ContactFormProps {
  contact?: ContactResponse
  companies: CompanyResponse[]
  /** The company to start with for a new contact (opened from that company or one of its applications). */
  presetCompanyId?: number
  submitting: boolean
  error: string
  /** Messages of single fields from the server's validation (field → message), shown at their fields. */
  fieldErrors?: Record<string, string>
  onSubmit: (request: ContactRequest) => Promise<void>
  onCancel: () => void
  readOnly: boolean
}

/** The fields of the form, as the request names them (the keys of the server's field errors). */
const FIELDS = ['companyId', 'firstName', 'lastName', 'position', 'email', 'phone', 'linkedinUrl', 'notes'] as const

const NO_FIELD_ERRORS: Record<string, string> = {}

export function ContactForm({
  contact,
  companies,
  presetCompanyId,
  submitting,
  error,
  fieldErrors = NO_FIELD_ERRORS,
  onSubmit,
  onCancel,
  readOnly,
}: ContactFormProps) {
  // A preset that is not among the companies (deleted meanwhile, a hand-edited link) falls back to the first one
  const preset = companies.find((company) => company.id === presetCompanyId)?.id
  const [companyId, setCompanyId] = useState(contact?.companyId ?? preset ?? companies[0]?.id ?? 0)
  const [firstName, setFirstName] = useState(contact?.firstName ?? '')
  const [lastName, setLastName] = useState(contact?.lastName ?? '')
  const [position, setPosition] = useState(contact?.position ?? '')
  const [email, setEmail] = useState(contact?.email ?? '')
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [linkedinUrl, setLinkedinUrl] = useState(contact?.linkedinUrl ?? '')
  const [notes, setNotes] = useState(contact?.notes ?? '')
  const { errorOf, others, clear, allCleared } = useFieldErrors(fieldErrors, FIELDS)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onSubmit({
      companyId,
      firstName: firstName.trim(),
      lastName: lastName.trim() || null,
      position: position.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      linkedinUrl: linkedinUrl.trim() || null,
      notes: notes.trim() || null,
    })
  }

  return (
    <form className="application-form" onSubmit={handleSubmit}>
      <FormError message={allCleared ? '' : error} others={others} />

      <div className="form-grid">
        <FormField label="Company" error={errorOf('companyId')}>
          {(aria) => (
            <select
              value={companyId}
              onChange={(event) => {
                setCompanyId(Number(event.target.value))
                clear('companyId')
              }}
              required
              disabled={readOnly}
              {...aria}
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
          )}
        </FormField>

        <FormField label="First name" error={errorOf('firstName')}>
          {(aria) => (
            <input
              ref={refuseBlank(firstName)}
              required
              maxLength={100}
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value)
                clear('firstName')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Last name" error={errorOf('lastName')}>
          {(aria) => (
            <input
              maxLength={100}
              value={lastName}
              onChange={(event) => {
                setLastName(event.target.value)
                clear('lastName')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Position" error={errorOf('position')}>
          {(aria) => (
            <input
              maxLength={255}
              value={position}
              onChange={(event) => {
                setPosition(event.target.value)
                clear('position')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Email" error={errorOf('email')}>
          {(aria) => (
            <input
              type="email"
              maxLength={255}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                clear('email')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Phone" error={errorOf('phone')}>
          {(aria) => (
            <input
              maxLength={50}
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                clear('phone')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="LinkedIn URL" error={errorOf('linkedinUrl')}>
          {(aria) => (
            <input
              type="url"
              maxLength={500}
              value={linkedinUrl}
              onChange={(event) => {
                setLinkedinUrl(event.target.value)
                clear('linkedinUrl')
              }}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>
      </div>

      <FormField label="Notes" error={errorOf('notes')}>
        {(aria) => (
          <textarea
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value)
              clear('notes')
            }}
            rows={5}
            disabled={readOnly}
            {...aria}
          />
        )}
      </FormField>

      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel}>
          Back
        </button>
        {!readOnly && (
          <button type="submit" className="button-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save contact'}
          </button>
        )}
      </div>
    </form>
  )
}
