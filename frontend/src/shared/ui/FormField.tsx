import { useId, type ReactNode } from 'react'

/** The attributes that tie a control to its message: marked invalid, and the message read as its description. */
export interface FieldAria {
  'aria-invalid'?: true
  'aria-describedby'?: string
}

interface FormFieldProps {
  label: ReactNode
  /** The server's message for this field, if any. */
  error?: string
  /** The control, given the attributes that tie it to the message. */
  children: (aria: FieldAria) => ReactNode
}

/**
 * A labelled control with the server's message for it. The message sits after the label, not inside it: the
 * label is the control's accessible name, and the message is read as its description (aria-describedby), not as
 * part of the name. Laid out like a plain form label (index.css, .form-field).
 */
export function FormField({ label, error, children }: FormFieldProps) {
  const errorId = `${useId()}-error`
  const aria: FieldAria = error ? { 'aria-invalid': true, 'aria-describedby': errorId } : {}
  return (
    <div className="form-field">
      <label>
        {label}
        {children(aria)}
      </label>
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
