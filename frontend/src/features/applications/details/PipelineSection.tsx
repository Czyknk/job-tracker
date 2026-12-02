import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime, fromDateTimeLocal, relativeTime, toDateTimeLocal } from '../../../shared/dates'
import { isFinalStatus, RECRUITMENT_STATUSES, STATUS_META, statusLabel } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { ActionMenu } from '../../../shared/ui/ActionMenu'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import type { ContactResponse } from '../../contacts/contactTypes'
import {
  attachContactToHistory,
  deleteHistoryEntry,
  detachContactFromHistory,
  updateHistoryEntry,
} from '../applicationApi'
import type { ApplicationResponse, RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'
import styles from './PipelineSection.module.css'

interface PipelineSectionProps {
  application: ApplicationResponse
  history: StatusHistoryResponse[]
  /** The contacts of the company, offered when correcting an entry. */
  contacts: ContactResponse[]
  canWrite: boolean
  /** After a correction: the backend recomputes the status and dates from the history. */
  onChanged: () => Promise<void>
}

/**
 * The status history as a timeline, newest first. Each entry can be corrected (status, date, note, contacts) in a
 * form that opens under it, or deleted; both live in the entry's "⋯" menu.
 */
export function PipelineSection({ application, history, contacts, canWrite, onChanged }: PipelineSectionProps) {
  const { accessToken } = useAuth()
  const confirm = useConfirm()
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingStatus, setEditingStatus] = useState<RecruitmentStatus>('FOUND')
  const [editingChangedAt, setEditingChangedAt] = useState('')
  const [editingNote, setEditingNote] = useState('')
  const [editingContactIds, setEditingContactIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  function startEdit(entry: StatusHistoryResponse) {
    setError('')
    setEditingId(entry.id)
    setEditingStatus(entry.status)
    setEditingChangedAt(toDateTimeLocal(entry.changedAt))
    setEditingNote(entry.note ?? '')
    setEditingContactIds(entry.contacts.map((contact) => contact.id))
  }

  async function saveEntry() {
    if (!accessToken || editingId === null) return
    setError('')
    setSaving(true)
    try {
      const currentEntry = history.find((entry) => entry.id === editingId)
      if (!currentEntry) {
        throw new Error('The history entry is no longer available. Reload the page.')
      }

      await updateHistoryEntry(application.id, editingId, {
        status: editingStatus,
        changedAt: fromDateTimeLocal(editingChangedAt),
        note: editingNote.trim() || null,
      }, accessToken)

      const currentContactIds = new Set(currentEntry.contacts.map((contact) => contact.id))
      const nextContactIds = new Set(editingContactIds)
      const attachIds = editingContactIds.filter((id) => !currentContactIds.has(id))
      const detachIds = currentEntry.contacts
        .map((contact) => contact.id)
        .filter((id) => !nextContactIds.has(id))

      const contactUpdates = await Promise.allSettled([
        ...attachIds.map((contactId) =>
          attachContactToHistory(application.id, editingId, contactId, accessToken)),
        ...detachIds.map((contactId) =>
          detachContactFromHistory(application.id, editingId, contactId, accessToken)),
      ])
      const failedUpdate = contactUpdates.find((result) => result.status === 'rejected')
      if (failedUpdate?.status === 'rejected') throw failedUpdate.reason

      await onChanged()
      setEditingId(null)
    } catch (requestError) {
      setError(problemMessage(
        requestError,
        requestError instanceof Error ? requestError.message : 'Unable to edit the history entry.',
      ))
      try {
        await onChanged()
      } catch {
        setError((current) =>
          `${current} Changes may be partially saved; reload the page to see the latest state.`,
        )
      }
    } finally {
      setSaving(false)
    }
  }

  async function deleteEntry(entry: StatusHistoryResponse) {
    if (!accessToken) return
    const entryName = `${statusLabel(entry.status)} (${formatDateTime(entry.changedAt)})`
    const confirmed = await confirm({
      title: `Remove the ${entryName} entry?`,
      message: 'It is removed from the history, and the current status follows the entries that are left. '
        + 'This cannot be undone.',
      confirmLabel: 'Remove entry',
      danger: true,
    })
    if (!confirmed) return
    setError('')
    try {
      await deleteHistoryEntry(application.id, entry.id, accessToken)
      await onChanged()
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to delete the history entry.'))
    }
  }

  // The company's contacts plus the ones already on the entry (a contact may have moved to another company)
  const editingEntry = history.find((entry) => entry.id === editingId)
  const editableContacts = [
    ...contacts,
    ...(editingEntry?.contacts ?? []),
  ].filter((contact, index, allContacts) =>
    allContacts.findIndex((candidate) => candidate.id === contact.id) === index)

  const newestFirst = [...history].reverse()

  return (
    <section className="pipeline-section" aria-labelledby="status-history-title">
      <div className="page-header">
        <div>
          <h2 id="status-history-title">Status history</h2>
        </div>
      </div>

      {error && editingId === null && <p className="form-error" role="alert">{error}</p>}

      {isFinalStatus(application.currentStatus) && (
        <p className={styles.final}>
          This process has ended with <strong>{statusLabel(application.currentStatus)}</strong>; no further status
          can follow. Entries can still be corrected.
        </p>
      )}

      {history.length === 0 ? (
        <p className={styles.empty}>No status history yet.</p>
      ) : (
        <ol className={styles.timeline}>
          {newestFirst.map((entry) => (
            <li key={entry.id} className={styles.entry} data-status-color={STATUS_META[entry.status].color}>
              <span className={styles.marker} aria-hidden="true" />
              <div className={styles.body}>
                <div className={styles.head}>
                  <div className={styles.headText}>
                    <StatusBadge status={entry.status} />
                    <time dateTime={entry.changedAt} className={styles.time} title={entry.changedAt}>
                      {formatDateTime(entry.changedAt)}
                      <span className={styles.relative}> · {relativeTime(entry.changedAt)}</span>
                    </time>
                  </div>
                  {canWrite && editingId !== entry.id && (
                    <div className={styles.menu}>
                      <ActionMenu
                        label={`Actions for the ${statusLabel(entry.status)} entry`}
                        actions={[
                          { label: 'Edit entry', onSelect: () => startEdit(entry) },
                          { label: 'Delete entry', onSelect: () => void deleteEntry(entry), danger: true },
                        ]}
                      />
                    </div>
                  )}
                </div>

                {entry.note && <p className={styles.note}>{entry.note}</p>}

                {entry.contacts.length > 0 && (
                  <ul className={styles.contacts} aria-label="Contacts involved">
                    {entry.contacts.map((contact) => (
                      <li key={contact.id}>{contact.firstName} {contact.lastName ?? ''}</li>
                    ))}
                  </ul>
                )}

                {editingId === entry.id && (
                  <form
                    className={styles.editor}
                    onSubmit={(event) => {
                      event.preventDefault()
                      void saveEntry()
                    }}
                    aria-label={`Edit the ${statusLabel(entry.status)} entry`}
                  >
                    {error && <p className="form-error" role="alert">{error}</p>}
                    <div className="form-grid">
                      <label>
                        Status
                        <select
                          value={editingStatus}
                          onChange={(event) => setEditingStatus(event.target.value as RecruitmentStatus)}
                        >
                          {RECRUITMENT_STATUSES.map((status) => (
                            <option key={status} value={status}>{statusLabel(status)}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Changed at
                        <input
                          type="datetime-local"
                          value={editingChangedAt}
                          onChange={(event) => setEditingChangedAt(event.target.value)}
                          required
                        />
                      </label>
                    </div>
                    <label>
                      Note
                      <textarea
                        value={editingNote}
                        onChange={(event) => setEditingNote(event.target.value)}
                        rows={3}
                        maxLength={2000}
                      />
                    </label>
                    <fieldset className="contact-selection">
                      <legend>Contacts involved</legend>
                      {editableContacts.length > 0
                        ? editableContacts.map((contact) => (
                          <label key={contact.id} className="contact-checkbox">
                            <input
                              type="checkbox"
                              checked={editingContactIds.includes(contact.id)}
                              disabled={saving}
                              onChange={(event) => {
                                setEditingContactIds((current) => event.target.checked
                                  ? [...current, contact.id]
                                  : current.filter((id) => id !== contact.id))
                              }}
                            />
                            {contact.firstName} {contact.lastName ?? ''}
                            {contact.position ? ` — ${contact.position}` : ''}
                          </label>
                        ))
                        : <p className={styles.empty}>No contacts are available for this company.</p>}
                    </fieldset>
                    <div className="form-actions">
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => {
                          setEditingId(null)
                          setError('')
                        }}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="button-primary" disabled={saving}>
                        {saving ? 'Saving...' : 'Save entry'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
