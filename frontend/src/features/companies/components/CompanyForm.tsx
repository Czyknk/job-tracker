import { useState, type FormEvent } from 'react'
import { FormError, FormField } from '../../../shared/ui/FormField'
import { refuseBlank } from '../../../shared/ui/refuseBlank'
import { useFieldErrors } from '../../../shared/ui/useFieldErrors'
import type { CompanyRequest, CompanyResponse } from '../companyTypes'
import styles from './CompanyForm.module.css'

interface CompanyFormProps {
  company?: CompanyResponse
  submitting: boolean
  error: string
  /** Messages of single fields from the server's validation (field → message), shown at their fields. */
  fieldErrors?: Record<string, string>
  onSubmit: (request: CompanyRequest) => Promise<void>
  onCancel: () => void
  readOnly: boolean
}

/** The fields of the form, as the request names them (the keys of the server's field errors). */
const FIELDS = ['name', 'industry', 'website', 'notes'] as const

const NO_FIELD_ERRORS: Record<string, string> = {}

export function CompanyForm({
  company,
  submitting,
  error,
  fieldErrors = NO_FIELD_ERRORS,
  onSubmit,
  onCancel,
  readOnly,
}: CompanyFormProps) {
  const [name, setName] = useState(company?.name ?? '')
  const [industry, setIndustry] = useState(company?.industry ?? '')
  const [website, setWebsite] = useState(company?.website ?? '')
  const [notes, setNotes] = useState(company?.notes ?? '')
  const { errorOf, others, clear, allCleared } = useFieldErrors(fieldErrors, FIELDS)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    await onSubmit({
      name: name.trim(),
      industry: industry.trim() || null,
      website: website.trim() || null,
      notes: notes.trim() || null,
    })
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <FormError message={allCleared ? '' : error} others={others} />

      <FormField label="Name" error={errorOf('name')}>
        {(aria) => (
          <input
            ref={refuseBlank(name)}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              clear('name')
            }}
            required
            maxLength={255}
            disabled={readOnly}
            {...aria}
          />
        )}
      </FormField>

      <FormField label="Industry" error={errorOf('industry')}>
        {(aria) => (
          <input
            value={industry}
            onChange={(event) => {
              setIndustry(event.target.value)
              clear('industry')
            }}
            maxLength={255}
            disabled={readOnly}
            {...aria}
          />
        )}
      </FormField>

      <FormField label="Website" error={errorOf('website')}>
        {(aria) => (
          <input
            type="url"
            value={website}
            onChange={(event) => {
              setWebsite(event.target.value)
              clear('website')
            }}
            maxLength={500}
            placeholder="https://example.com"
            disabled={readOnly}
            {...aria}
          />
        )}
      </FormField>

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
            {submitting ? 'Saving...' : 'Save company'}
          </button>
        )}
      </div>
    </form>
  )
}
