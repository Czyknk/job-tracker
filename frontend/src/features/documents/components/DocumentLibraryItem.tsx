import { useEffect, useRef, useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import type { MenuAction } from '../../../shared/ui/ActionMenu'
import { FormError } from '../../../shared/ui/FormField'
import type { DocumentResponse, DocumentType } from '../documentTypes'
import { DocumentRow } from './DocumentRow'
import styles from './DocumentRow.module.css'
import { DocumentUsage } from './DocumentUsage'

interface DocumentLibraryItemProps {
  document: DocumentResponse
  canWrite: boolean
  onDownload: (document: DocumentResponse) => void
  /** Saves a new name or type; rejects with the API error, which the editor shows. */
  onSave: (document: DocumentResponse, name: string, type: DocumentType) => Promise<void>
  onArchive: (document: DocumentResponse, archived: boolean) => void
  onDelete: (document: DocumentResponse) => void
}

/** What the editor in place changes; each has its own menu item, so neither hides inside the other. */
type EditMode = 'name' | 'type'

/** A library document: its usage, the "⋯" actions, and renaming or changing the type in place. */
export function DocumentLibraryItem({
  document,
  canWrite,
  onDownload,
  onSave,
  onArchive,
  onDelete,
}: DocumentLibraryItemProps) {
  const [mode, setMode] = useState<EditMode | null>(null)
  const editing = mode !== null
  const [name, setName] = useState('')
  const [type, setType] = useState<DocumentType>(document.type)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const rowRef = useRef<HTMLElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const typeRef = useRef<HTMLSelectElement>(null)
  // Set when the editor closes: the menu button is hidden while editing, so focus goes back to the row
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (mode === 'name') {
      nameRef.current?.select()
    } else if (mode === 'type') {
      typeRef.current?.focus()
    } else if (restoreFocus.current) {
      restoreFocus.current = false
      rowRef.current?.focus()
    }
  }, [mode])

  function startEdit(next: EditMode) {
    setName(document.name)
    setType(document.type)
    setError('')
    setMode(next)
  }

  function stopEdit() {
    restoreFocus.current = true
    setMode(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(document, name.trim(), type)
      stopEdit()
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to save the document.'))
    } finally {
      setSaving(false)
    }
  }

  const actions: MenuAction[] = []
  if (document.hasFile) actions.push({ label: 'Download', onSelect: () => onDownload(document) })
  if (canWrite) {
    actions.push(
      { label: 'Rename…', onSelect: () => startEdit('name') },
      { label: 'Change type…', onSelect: () => startEdit('type') },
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
          aria-label={mode === 'name' ? `Rename ${document.name}` : `Change the type of ${document.name}`}
        >
          <FormError message={error} />
          {mode === 'name' ? (
            <label className={styles.editorField}>
              Name
              <input
                ref={nameRef}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                required
              />
            </label>
          ) : (
            <label className={styles.editorField}>
              Type of “{document.name}”
              <select
                ref={typeRef}
                value={type}
                onChange={(event) => setType(event.target.value as DocumentType)}
              >
                {optionsOf(DOCUMENT_TYPE_LABELS).map((item) => (
                  <option key={item} value={item}>{DOCUMENT_TYPE_LABELS[item]}</option>
                ))}
              </select>
            </label>
          )}
          <div className="form-actions">
            <button type="button" className="button-secondary" onClick={stopEdit} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              className="button-primary"
              disabled={saving || !name.trim() || (name.trim() === document.name && type === document.type)}
            >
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
