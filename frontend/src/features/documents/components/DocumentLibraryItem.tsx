import { useEffect, useRef, useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import type { MenuAction } from '../../../shared/ui/ActionMenu'
import type { DocumentResponse, DocumentType } from '../documentTypes'
import { DocumentRow } from './DocumentRow'
import styles from './DocumentRow.module.css'
import { DocumentUsage } from './DocumentUsage'

interface DocumentLibraryItemProps {
  document: DocumentResponse
  canWrite: boolean
  onDownload: (document: DocumentResponse) => void
  /** Saves a new name and type; rejects with the API error, which the editor shows. */
  onRename: (document: DocumentResponse, name: string, type: DocumentType) => Promise<void>
  onArchive: (document: DocumentResponse, archived: boolean) => void
  onDelete: (document: DocumentResponse) => void
}

/** A library document: its usage, the "⋯" actions, and renaming in place. */
export function DocumentLibraryItem({
  document,
  canWrite,
  onDownload,
  onRename,
  onArchive,
  onDelete,
}: DocumentLibraryItemProps) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState<DocumentType>(document.type)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const rowRef = useRef<HTMLElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  // Set when the editor closes: the menu button is hidden while editing, so focus goes back to the row
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (editing) {
      nameRef.current?.select()
    } else if (restoreFocus.current) {
      restoreFocus.current = false
      rowRef.current?.focus()
    }
  }, [editing])

  function startEdit() {
    setName(document.name)
    setType(document.type)
    setError('')
    setEditing(true)
  }

  function stopEdit() {
    restoreFocus.current = true
    setEditing(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onRename(document, name.trim(), type)
      stopEdit()
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to rename the document.'))
    } finally {
      setSaving(false)
    }
  }

  const actions: MenuAction[] = []
  if (document.hasFile) actions.push({ label: 'Download', onSelect: () => onDownload(document) })
  if (canWrite) {
    actions.push(
      { label: 'Rename…', onSelect: startEdit },
      document.archived
        ? { label: 'Restore', onSelect: () => onArchive(document, false) }
        : { label: 'Archive', onSelect: () => onArchive(document, true) },
      // A used document keeps the record of what was sent, so the server only lets it be archived
      document.applicationCount > 0
        ? { label: 'Delete (in use: archive instead)', onSelect: () => {}, disabled: true }
        : { label: 'Delete', onSelect: () => onDelete(document), danger: true },
    )
  }

  return (
    <DocumentRow ref={rowRef} document={document} actions={actions} editing={editing}>
      {editing ? (
        <form
          className={styles.editor}
          onSubmit={(event) => void handleSubmit(event)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              stopEdit()
            }
          }}
          aria-label={`Rename ${document.name}`}
        >
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className={styles.editorFields}>
            <label>
              Name
              <input
                ref={nameRef}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                required
              />
            </label>
            <label>
              Type
              <select value={type} onChange={(event) => setType(event.target.value as DocumentType)}>
                {optionsOf(DOCUMENT_TYPE_LABELS).map((item) => (
                  <option key={item} value={item}>{DOCUMENT_TYPE_LABELS[item]}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button type="button" className="button-secondary" onClick={stopEdit} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="button-primary" disabled={saving || !name.trim()}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <DocumentUsage document={document} />
      )}
    </DocumentRow>
  )
}
