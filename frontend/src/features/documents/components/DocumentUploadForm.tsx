import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import { FormError } from '../../../shared/ui/FormField'
import { formatFileSize, MAX_UPLOAD_MB } from '../documentFormat'
import type { DocumentType } from '../documentTypes'

interface DocumentUploadFormProps {
  submitting: boolean
  error: string
  onSubmit: (
    file: File,
    name: string,
    type: DocumentType,
  ) => Promise<void>
  onCancel: () => void
}

/** Uploads a file to the library; the server dates it today. Without a name, the file name is used. */
export function DocumentUploadForm({
  submitting,
  error,
  onSubmit,
  onCancel,
}: DocumentUploadFormProps) {
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<DocumentType>('CV')
  const [fileError, setFileError] = useState('')
  const fileNoteId = useId()

  // A file over the limit is refused here, before it is sent: the server would refuse it only after the upload
  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    const tooLarge = selected !== null && selected.size > MAX_UPLOAD_MB * 1024 * 1024
    const message = tooLarge
      ? `This file is ${formatFileSize(selected.size)}; the limit is ${MAX_UPLOAD_MB} MB.`
      : ''
    // The browser then blocks the form's submission and points at the field, like for any other invalid value
    event.target.setCustomValidity(message)
    setFileError(message)
    setFile(selected)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || fileError) return
    await onSubmit(file, name.trim(), type)
  }

  return (
    <form className="application-form" onSubmit={handleSubmit}>
      <FormError message={error} />

      {/* The limit and the message stay out of the label, so they describe the field rather than name it
          (the layout of FormField, which has no alert: this message comes on choosing a file, not on saving) */}
      <div className="form-field">
        <label>
          File
          <input
            type="file"
            required
            onChange={handleFileChange}
            aria-describedby={fileNoteId}
            aria-invalid={fileError ? true : undefined}
          />
        </label>
        {fileError
          ? <span id={fileNoteId} className="field-error" role="alert">{fileError}</span>
          : <span id={fileNoteId} className="field-hint">Up to {MAX_UPLOAD_MB} MB</span>}
      </div>

      <div className="form-grid">
        <label>
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={255}
            placeholder="The file name when empty"
          />
        </label>

        <label>
          Type
          <select
            value={type}
            onChange={(event) => setType(event.target.value as DocumentType)}
          >
            {optionsOf(DOCUMENT_TYPE_LABELS).map((item) => (
              <option key={item} value={item}>{DOCUMENT_TYPE_LABELS[item]}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button-primary" disabled={submitting}>
          {submitting ? 'Uploading...' : 'Upload document'}
        </button>
      </div>
    </form>
  )
}
