import { useState, type FormEvent } from 'react'
import { todayIso } from '../../../shared/dates'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import type { DocumentType } from '../documentTypes'

interface DocumentUploadFormProps {
  submitting: boolean
  error: string
  onSubmit: (
    file: File,
    name: string,
    type: DocumentType,
    uploadDate: string,
  ) => Promise<void>
  onCancel: () => void
}


export function DocumentUploadForm({
  submitting,
  error,
  onSubmit,
  onCancel,
}: DocumentUploadFormProps) {
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<DocumentType>('CV')
  const [uploadDate, setUploadDate] = useState(todayIso)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) return
    await onSubmit(file, name.trim(), type, uploadDate)
  }

  return (
    <form className="application-form" onSubmit={handleSubmit}>
      {error && <p className="form-error" role="alert">{error}</p>}

      <label>
        File
        <input
          type="file"
          required
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>

      <div className="form-grid">
        <label>
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={255}
            placeholder="Optional"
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

        <label>
          Upload date
          <input
            type="date"
            value={uploadDate}
            onChange={(event) => setUploadDate(event.target.value)}
          />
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
