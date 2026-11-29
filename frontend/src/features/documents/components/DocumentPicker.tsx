import { useId } from 'react'
import { formatDate } from '../../../shared/dates'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import { newestFirst } from '../documentChoice'
import type { DocumentResponse } from '../documentTypes'

interface DocumentPickerProps {
  legend: string
  /** The library to choose from; archived documents are left out. */
  documents: DocumentResponse[]
  /** Documents already attached to the application: shown checked and fixed, they are sent anyway. */
  attachedIds: number[]
  value: number[]
  onChange: (value: number[]) => void
}

/** Checkboxes for the documents sent with an application, grouped by type, newest first. */
export function DocumentPicker({ legend, documents, attachedIds, value, onChange }: DocumentPickerProps) {
  const baseId = useId()
  const active = documents.filter((document) => !document.archived).sort(newestFirst)

  function toggle(documentId: number, checked: boolean) {
    onChange(checked ? [...value, documentId] : value.filter((id) => id !== documentId))
  }

  return (
    <fieldset className="document-picker">
      <legend>{legend}</legend>

      {active.length === 0 ? (
        <p className="section-hint">
          No documents yet.{' '}
          {/* A new tab keeps the dialog and what is typed in it */}
          <a href="/documents" target="_blank" rel="noreferrer">Upload a CV in Documents</a>
        </p>
      ) : (
        optionsOf(DOCUMENT_TYPE_LABELS).map((type) => {
          const ofType = active.filter((document) => document.type === type)
          if (ofType.length === 0) return null
          return (
            <div key={type} className="document-picker-group" role="group" aria-labelledby={`${baseId}-${type}`}>
              <p id={`${baseId}-${type}`} className="document-picker-type">{DOCUMENT_TYPE_LABELS[type]}</p>
              {ofType.map((document) => {
                const attached = attachedIds.includes(document.id)
                return (
                  <label key={document.id} className="check-row document-option">
                    <input
                      type="checkbox"
                      checked={attached || value.includes(document.id)}
                      disabled={attached}
                      onChange={(event) => toggle(document.id, event.target.checked)}
                    />
                    <span>
                      {document.name}
                      <span className="muted">
                        {' · '}
                        {attached
                          ? 'already attached'
                          : document.lastSentOn
                            ? `last sent ${formatDate(document.lastSentOn)}`
                            : `not sent yet, uploaded ${formatDate(document.uploadDate)}`}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          )
        })
      )}
    </fieldset>
  )
}
