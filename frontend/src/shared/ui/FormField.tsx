import { useId, type ReactNode } from 'react'

/** The attributes that tie a control to its message and hint: marked invalid, and both read as its description. */
export interface FieldAria {
  'aria-invalid'?: true
  'aria-describedby'?: string
}

interface FormFieldProps {
  label: ReactNode
  /** The server's message for this field, if any. */
  error?: string
  /** A short note under the control, e.g. a character count; read as part of its description. */
  hint?: ReactNode
  /** The control, given the attributes that tie it to the message and the hint. */
  children: (aria: FieldAria) => ReactNode
}

/**
 * A labelled control with the server's message for it. The message (and a hint) sit after the label, not inside
 * it: the label is the control's accessible name, and the message and hint are read as its description
 * (aria-describedby), not as part of the name. Laid out like a plain form label (index.css, .form-field).
 */
export function FormField({ label, error, hint, children }: FormFieldProps) {
  const baseId = useId()
  const errorId = `${baseId}-error`
  const hintId = `${baseId}-hint`
  const describedBy = [error && errorId, hint !== undefined && hintId].filter(Boolean).join(' ')
  const aria: FieldAria = {
    ...(error ? { 'aria-invalid': true } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  }
  return (
    <div className="form-field">
      <label>
        {label}
        {children(aria)}
      </label>
      {hint !== undefined && <span id={hintId} className="field-hint">{hint}</span>}
      {error && <span id={errorId} className="field-error">{error}</span>}
    </div>
  )
}

interface FormErrorProps {
  message: string
  /** Field messages with no field in the form, as [field, message]. */
  others?: [string, string][]
}

/** The general error of a form, with the field messages that have no field to show at. */
export function FormError({ message, others = [] }: FormErrorProps) {
  if (!message) return null
  return (
    <div className="form-error" role="alert">
      <p className="form-error-text">{message}</p>
      {others.length > 0 && (
        <ul className="form-error-list">
          {others.map(([field, fieldMessage]) => <li key={field}>{field}: {fieldMessage}</li>)}
        </ul>
      )}
    </div>
  )
}
