import { useEffect, useRef, useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime, fromDateTimeLocal, relativeDays, toDateTimeLocal } from '../../../shared/dates'
import { FormError } from '../../../shared/ui/FormField'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { updateApplicationNextStep } from '../applicationApi'
import type { ApplicationResponse } from '../applicationTypes'
import styles from './PlannedStep.module.css'

// Matches @Size(max = 200) on nextStepNote in the backend
const NOTE_MAX = 200

interface PlannedStepProps {
  application: ApplicationResponse
  canWrite: boolean
  onSaved: (application: ApplicationResponse) => void
}

/**
 * The planned next step (an interview, a task, a follow-up) with a quick in-place edit. It only sets
 * nextStepAt / nextStepNote; changing the status is the "Next step" button.
 */
export function PlannedStep({ application, canWrite, onSaved }: PlannedStepProps) {
  const { accessToken } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [when, setWhen] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const firstFieldRef = useRef<HTMLInputElement>(null)
  // Set when the editor closes, so the Edit button gets the focus back once it is rendered again
  const returnFocus = useRef(false)
  const planned = Boolean(application.nextStepAt || application.nextStepNote)

  useEffect(() => {
    if (editing) {
      firstFieldRef.current?.focus()
    } else if (returnFocus.current) {
      returnFocus.current = false
      editButtonRef.current?.focus()
    }
  }, [editing])

  function startEdit() {
    setWhen(application.nextStepAt ? toDateTimeLocal(application.nextStepAt) : '')
    setNote(application.nextStepNote ?? '')
    setError('')
    setEditing(true)
  }

  function stopEdit() {
    returnFocus.current = true
    setEditing(false)
  }

  async function save(nextStepAt: string | null, nextStepNote: string | null) {
    if (!accessToken) return
    const previous = { nextStepAt: application.nextStepAt, nextStepNote: application.nextStepNote }
    setSaving(true)
    setError('')
    try {
      onSaved(await updateApplicationNextStep(application.id, { nextStepAt, nextStepNote }, accessToken))
      stopEdit()
      toast.show({
        message: nextStepAt || nextStepNote ? 'Planned step saved' : 'Planned step cleared',
        action: {
          label: 'Undo',
          onAction: () => {
            updateApplicationNextStep(application.id, previous, accessToken)
              .then(onSaved)
              .catch((requestError: unknown) => toast.show({
                message: problemMessage(requestError, 'Unable to undo the change.'),
              }))
          },
        },
      })
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to save the planned step.'))
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(when ? fromDateTimeLocal(when) : null, note.trim() || null)
  }

  if (editing) {
    return (
      <form
        className={styles.editor}
        onSubmit={handleSubmit}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            stopEdit()
          }
        }}
        aria-label="Edit the planned step"
      >
        <FormError message={error} />
        <div className={styles.fields}>
          <label>
            When
            <input
              ref={firstFieldRef}
              type="datetime-local"
              value={when}
              onChange={(event) => setWhen(event.target.value)}
            />
          </label>
          <label>
            What
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={NOTE_MAX}
              placeholder="e.g. Tech interview with the team lead"
            />
          </label>
        </div>
        <div className={styles.actions}>
          {planned && (
            <button
              type="button"
              className={`button-link ${styles.clear}`}
              onClick={() => void save(null, null)}
              disabled={saving}
            >
              Clear
            </button>
          )}
          <button type="button" className="button-secondary" onClick={stopEdit} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className={styles.summary}>
      <strong>Planned:</strong>
      {planned ? (
        <>
          {application.nextStepNote && <span>{application.nextStepNote}</span>}
          {application.nextStepAt && (
            <time dateTime={application.nextStepAt}>
              {formatDateTime(application.nextStepAt)}{' '}
              <span className={styles.muted}>({relativeDays(application.nextStepAt)})</span>
            </time>
          )}
        </>
      ) : (
        <span className={styles.muted}>Nothing planned</span>
      )}
      {canWrite && (
        <button
          ref={editButtonRef}
          type="button"
          className={`button-link ${styles.edit}`}
          onClick={startEdit}
          aria-label={planned ? 'Edit the planned step' : 'Plan a step'}
        >
          {planned ? 'Edit' : 'Plan'}
        </button>
      )}
    </div>
  )
}
