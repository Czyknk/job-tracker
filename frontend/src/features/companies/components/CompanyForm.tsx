import { useId, useState, type FormEvent } from 'react'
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
type Field = typeof FIELDS[number]

export function CompanyForm({
  company,
  submitting,
  error,
  fieldErrors = {},
  onSubmit,
  onCancel,
  readOnly,
}: CompanyFormProps) {
  const [name, setName] = useState(company?.name ?? '')
  const [industry, setIndustry] = useState(company?.industry ?? '')
  const [website, setWebsite] = useState(company?.website ?? '')
  const [notes, setNotes] = useState(company?.notes ?? '')
  const baseId = useId()

  // A message for a field this form does not have would otherwise be lost: it goes under the general error
  const otherErrors = Object.entries(fieldErrors).filter(([field]) => !(FIELDS as readonly string[]).includes(field))

  /** The props that tie a field to its message: marked invalid, and the message read with it. */
  function invalidProps(field: Field) {
    return Object.hasOwn(fieldErrors, field)
      ? { 'aria-invalid': true, 'aria-describedby': `${baseId}-${field}-error` }
      : {}
  }

  function fieldError(field: Field) {
    return Object.hasOwn(fieldErrors, field) && (
      <span id={`${baseId}-${field}-error`} className="field-error">{fieldErrors[field]}</span>
    )
  }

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
      {error && (
        <div className="form-error" role="alert">
          <p className={styles.errorText}>{error}</p>
          {otherErrors.length > 0 && (
            <ul className={styles.errorList}>
              {otherErrors.map(([field, message]) => <li key={field}>{field}: {message}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className={styles.field}>
        <label>
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={255}
            disabled={readOnly}
            {...invalidProps('name')}
          />
        </label>
        {fieldError('name')}
      </div>

      <div className={styles.field}>
        <label>
          Industry
          <input
            value={industry}
            onChange={(event) => setIndustry(event.target.value)}
            maxLength={255}
            disabled={readOnly}
            {...invalidProps('industry')}
          />
        </label>
        {fieldError('industry')}
      </div>

      <div className={styles.field}>
        <label>
          Website
          <input
            type="url"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            maxLength={500}
            placeholder="https://example.com"
            disabled={readOnly}
            {...invalidProps('website')}
          />
        </label>
        {fieldError('website')}
      </div>

      <div className={styles.field}>
        <label>
          Notes
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={5}
            disabled={readOnly}
            {...invalidProps('notes')}
          />
        </label>
        {fieldError('notes')}
      </div>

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
