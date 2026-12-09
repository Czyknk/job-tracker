import { useEffect, useRef, useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime } from '../../../shared/dates'
import { ActionMenu, type MenuAction } from '../../../shared/ui/ActionMenu'
import { FormError } from '../../../shared/ui/FormField'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import styles from './SummariesSection.module.css'
import { languageName } from './summaryLanguages'
import type { SummaryVersions } from './useSummaryVersions'

// Matches @Size(max = 20000) on EditSummaryRequest in the backend
const TEXT_MAX = 20000

interface SummaryCardProps {
  summary: OfferSummaryResponse
  versions: SummaryVersions
  canWrite: boolean
}

/** One summary version: its text, where it came from, and Edit / Pin / Delete in the "⋯" menu. */
export function SummaryCard({ summary, versions, canWrite }: SummaryCardProps) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const cardRef = useRef<HTMLElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const generatedAt = formatDateTime(summary.generatedAt)

  // Set when the editor closes: the menu button is gone while editing, so focus goes back to the card itself
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (editing) {
      textareaRef.current?.focus()
    } else if (restoreFocus.current) {
      restoreFocus.current = false
      cardRef.current?.focus()
    }
  }, [editing])

  function startEdit() {
    setText(summary.summaryText)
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
      await versions.save(summary, text)
      stopEdit()
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to save the summary.'))
    } finally {
      setSaving(false)
    }
  }

  const busy = versions.busyId === summary.id
  const actions: MenuAction[] = [
    { label: 'Edit', onSelect: startEdit, disabled: busy },
    summary.pinned
      ? { label: 'Unpin', onSelect: () => versions.unpin(summary), disabled: busy }
      : { label: 'Pin as current', onSelect: () => versions.pin(summary), disabled: busy },
    { label: 'Delete version', onSelect: () => versions.remove(summary), danger: true, disabled: busy },
  ]

  return (
    <article ref={cardRef} className={styles.card} tabIndex={-1} aria-label={`Summary from ${generatedAt}`}>
      <div className={styles.head}>
        <p className={styles.meta}>
          {summary.pinned && <span className={styles.pinned}>Pinned</span>}
          <span>{languageName(summary.language)}</span>
          <time dateTime={summary.generatedAt}>{generatedAt}</time>
          {summary.modelUsed && <span>{summary.modelUsed}</span>}
          {summary.editedAt && (
            <span title={`Edited ${formatDateTime(summary.editedAt)}`}>edited</span>
          )}
        </p>
        {canWrite && !editing && (
          <ActionMenu label={`Actions for the summary from ${generatedAt}`} actions={actions} />
        )}
      </div>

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
          aria-label="Edit the summary"
        >
          <FormError message={error} />
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={TEXT_MAX}
            rows={10}
            required
            aria-label="Summary text"
          />
          <div className="form-actions">
            <button type="button" className="button-secondary" onClick={stopEdit} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="button-primary" disabled={saving || !text.trim()}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      ) : (
        <p className={styles.text}>{summary.summaryText}</p>
      )}
    </article>
  )
}
