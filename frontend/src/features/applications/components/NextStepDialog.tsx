import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime, fromDateTimeLocal, toDateTimeLocal } from '../../../shared/dates'
import { nextStatusOptions, STATUS_META, statusLabel } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { FormError } from '../../../shared/ui/FormField'
import type { ContactResponse } from '../../contacts/contactTypes'
import { DocumentPicker } from '../../documents/components/DocumentPicker'
import { lastSentCv } from '../../documents/documentChoice'
import type { DocumentResponse } from '../../documents/documentTypes'
import type {
  ApplicationResponse,
  NextStepRequest,
  RecruitmentStatus,
  StatusHistoryResponse,
} from '../applicationTypes'
import styles from './NextStepDialog.module.css'

// Matches the backend limits (ChangeStatusRequest.note, NextStepRequest.nextStepNote)
const NOTE_MAX = 2000
const NEXT_STEP_NOTE_MAX = 200

/** What the user decided in the dialog; the page performs the API calls (and offers Undo). */
export interface NextStepDecision {
  status: RecruitmentStatus
  /** ISO instant, or null for "now". */
  changedAt: string | null
  note: string | null
  contactIds: number[]
  /**
   * Set only when a FOUND application is marked as applied (saved through /apply): the documents sent with it,
   * without the ones attached before.
   */
  documentIds: number[] | null
  /** The new planned next step, or null to leave it as it is. */
  nextStep: NextStepRequest | null
  archive: boolean
}

interface NextStepDialogProps {
  application: ApplicationResponse
  contacts: ContactResponse[]
  /** The active document library, offered when applying. */
  documents: DocumentResponse[]
  /** Documents already attached to the application. */
  attachedDocumentIds: number[]
  /** The status history, to warn when the chosen date is before the latest stage. */
  history: StatusHistoryResponse[]
  /** The status selected when the dialog opens, e.g. APPLIED for "Mark as applied". */
  initialStatus?: RecruitmentStatus
  onSubmit: (decision: NextStepDecision) => Promise<void>
  onClose: () => void
}

/**
 * Moves an application to its next status. Rendered only while open: every opening starts with fresh values.
 * A native modal <dialog> traps focus and closes on Escape.
 */
export function NextStepDialog({
  application,
  contacts,
  documents,
  attachedDocumentIds,
  initialStatus,
  history,
  onSubmit,
  onClose,
}: NextStepDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const options = nextStatusOptions(application.currentStatus)
  // Fixed when the dialog opens; an untouched "When" is sent as null, so the backend stamps the exact time
  const [now] = useState(() => toDateTimeLocal(new Date()))
  const currentNextStepAt = application.nextStepAt ? toDateTimeLocal(application.nextStepAt) : ''
  const currentNextStepNote = application.nextStepNote ?? ''

  const [status, setStatus] = useState<RecruitmentStatus>(
    initialStatus && options.includes(initialStatus) ? initialStatus : options[0],
  )
  // The last sent CV (or the newest one) is preselected, unless it was attached already (then it is sent anyway)
  const [documentIds, setDocumentIds] = useState<number[]>(() => {
    const cv = lastSentCv(documents)
    return cv && !attachedDocumentIds.includes(cv.id) ? [cv.id] : []
  })
  const [changedAt, setChangedAt] = useState(now)
  const [note, setNote] = useState('')
  const [contactIds, setContactIds] = useState<number[]>([])
  const [nextStepAt, setNextStepAt] = useState(currentNextStepAt)
  const [nextStepNote, setNextStepNote] = useState(currentNextStepNote)
  const [confirming, setConfirming] = useState(false)
  const [archive, setArchive] = useState(false)
  const [clearNextStep, setClearNextStep] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const endsProcess = STATUS_META[status].closed
  // The backend makes a new entry the current status only if it is not earlier than the latest real stage
  // (FOUND does not count); an earlier one is recorded as past. Say so before saving, not after.
  const latestStage = history
    .filter((entry) => entry.status !== 'FOUND')
    .reduce<StatusHistoryResponse | null>((latest, entry) =>
      latest === null || entry.changedAt > latest.changedAt ? entry : latest, null)
  const beforeLatest = latestStage !== null && changedAt !== '' && changedAt !== now
    // As numbers: the two ISO strings differ in format (".000Z" from the browser, "Z" from the API)
    && Date.parse(fromDateTimeLocal(changedAt)) < Date.parse(latestStage.changedAt)
  const warningId = `${titleId}-when-warning`
  // Applying from FOUND goes through /apply, which also records the documents that were sent
  const applying = application.currentStatus === 'FOUND' && status === 'APPLIED'
  const hasNextStep = Boolean(application.nextStepAt || application.nextStepNote)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function nextStepChange(): NextStepRequest | null {
    if (endsProcess) {
      return hasNextStep && clearNextStep ? { nextStepAt: null, nextStepNote: null } : null
    }
    if (nextStepAt === currentNextStepAt && nextStepNote.trim() === currentNextStepNote) return null
    return {
      nextStepAt: nextStepAt ? fromDateTimeLocal(nextStepAt) : null,
      nextStepNote: nextStepNote.trim() || null,
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Ending the process gets a second look first
    if (endsProcess && !confirming) {
      setConfirming(true)
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await onSubmit({
        status,
        changedAt: changedAt && changedAt !== now ? fromDateTimeLocal(changedAt) : null,
        note: note.trim() || null,
        contactIds,
        documentIds: applying ? documentIds : null,
        nextStep: nextStepChange(),
        archive: endsProcess && archive && !application.archived,
      })
    } catch (submitError) {
      // e.g. a final status dated before the latest stage: stay open and explain
      setError(problemMessage(submitError, 'Unable to change the status.'))
      setConfirming(false)
      setSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        // Escape while saving would leave the request running without a way to see its result
        if (submitting) event.preventDefault()
      }}
    >
      <form className="modal-body" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 id={titleId}>{applying ? 'Mark as applied' : 'Next step'}</h2>
          <p className="section-hint">{application.position} · {application.companyName}</p>
        </div>

        <FormError message={error} />

        {confirming ? (
          <div className={styles.confirm}>
            <p>
              Mark this application as <StatusBadge status={status} />?
              {STATUS_META[status].final
                ? ' This ends the process: no further status can follow (Undo still works right after).'
                : ' It will count as closed until it moves on again.'}
            </p>
            {hasNextStep && (
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={clearNextStep}
                  onChange={(event) => setClearNextStep(event.target.checked)}
                />
                Clear the planned next step
              </label>
            )}
            {!application.archived && (
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={archive}
                  onChange={(event) => setArchive(event.target.checked)}
                />
                Archive the application (hide it from the active list)
              </label>
            )}
          </div>
        ) : (
          <>
            <fieldset className={styles.statusOptions}>
              <legend>New status</legend>
              {options.map((option) => (
                <label key={option} className={styles.statusOption}>
                  <input
                    type="radio"
                    name="next-status"
                    value={option}
                    checked={status === option}
                    onChange={() => setStatus(option)}
                  />
                  <StatusBadge status={option} />
                </label>
              ))}
            </fieldset>

            <div className="form-grid">
              <label>
                When
                <input
                  type="datetime-local"
                  value={changedAt}
                  max={now}
                  aria-describedby={beforeLatest ? warningId : undefined}
                  onChange={(event) => setChangedAt(event.target.value)}
                />
              </label>
            </div>
            {beforeLatest && latestStage && (
              <p id={warningId} className={styles.warning} role="status">
                This is before the latest stage ({statusLabel(latestStage.status)},{' '}
                {formatDateTime(latestStage.changedAt)}).{' '}
                {STATUS_META[status].final
                  ? 'A final status must be the latest entry, so it cannot be saved with this date.'
                  : 'It will be added to the history as an earlier stage and will not change the current status.'}
              </p>
            )}

            <label>
              Note
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                maxLength={NOTE_MAX}
                placeholder="Optional, e.g. how the call went"
              />
            </label>

            {contacts.length > 0 && (
              <fieldset className="contact-selection">
                <legend>Contacts involved</legend>
                {contacts.map((contact) => (
                  <label key={contact.id} className="contact-checkbox">
                    <input
                      type="checkbox"
                      checked={contactIds.includes(contact.id)}
                      onChange={(event) => {
                        setContactIds((current) => event.target.checked
                          ? [...current, contact.id]
                          : current.filter((id) => id !== contact.id))
                      }}
                    />
                    {contact.firstName} {contact.lastName ?? ''}
                  </label>
                ))}
              </fieldset>
            )}

            {applying && (
              <DocumentPicker
                legend="Documents sent"
                documents={documents}
                attachedIds={attachedDocumentIds}
                value={documentIds}
                onChange={setDocumentIds}
              />
            )}

            {!endsProcess && (
              <fieldset className="salary-fields">
                <legend>Planned next step</legend>
                <div className="form-grid">
                  <label>
                    When
                    <input
                      type="datetime-local"
                      value={nextStepAt}
                      onChange={(event) => setNextStepAt(event.target.value)}
                    />
                  </label>
                  <label>
                    What
                    <input
                      value={nextStepNote}
                      onChange={(event) => setNextStepNote(event.target.value)}
                      maxLength={NEXT_STEP_NOTE_MAX}
                      placeholder="e.g. Technical interview"
                    />
                  </label>
                </div>
              </fieldset>
            )}
          </>
        )}

        <div className="form-actions">
          {confirming ? (
            <button type="button" className="button-secondary" onClick={() => setConfirming(false)}>
              Back
            </button>
          ) : (
            <button
              type="button"
              className="button-secondary"
              onClick={() => dialogRef.current?.close()}
              disabled={submitting}
            >
              Cancel
            </button>
          )}
          <button type="submit" className={endsProcess ? 'button-danger' : 'button-primary'} disabled={submitting}>
            {submitting
              ? 'Saving...'
              : endsProcess && !confirming ? 'Continue' : `Move to ${statusLabel(status)}`}
          </button>
        </div>
      </form>
    </dialog>
  )
}
