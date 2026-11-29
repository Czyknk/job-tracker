import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime, fromDateTimeLocal, toDateTimeLocal } from '../../../shared/dates'
import { isFinalStatus, RECRUITMENT_STATUSES, statusLabel } from '../../../shared/status/status'
import { useAuth } from '../../auth/useAuth'
import type { ContactResponse } from '../../contacts/contactTypes'
import {
  attachContactToHistory,
  deleteHistoryEntry,
  detachContactFromHistory,
  updateHistoryEntry,
} from '../applicationApi'
import type { ApplicationResponse, RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'

interface PipelineSectionProps {
  application: ApplicationResponse
  history: StatusHistoryResponse[]
  /** The contacts of the company, offered when correcting an entry. */
  contacts: ContactResponse[]
  canWrite: boolean
  /** After a correction: the backend recomputes the status and dates from the history. */
  onChanged: () => Promise<void>
}

/** The status history, newest first, with corrections (edit, delete) of single entries. */
export function PipelineSection({ application, history, contacts, canWrite, onChanged }: PipelineSectionProps) {
  const { accessToken } = useAuth()
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingStatus, setEditingStatus] = useState<RecruitmentStatus>('FOUND')
  const [editingChangedAt, setEditingChangedAt] = useState('')
  const [editingNote, setEditingNote] = useState('')
  const [editingContactIds, setEditingContactIds] = useState<number[]>([])
  const [saving, setSaving] = useState(false)

  function startEdit(entry: StatusHistoryResponse) {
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

  async function deleteEntry(entryId: number) {
    if (!accessToken) return
    if (!window.confirm('Undo this history entry?')) return
    setError('')
    try {
      await deleteHistoryEntry(application.id, entryId, accessToken)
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

  return (
    <section className="pipeline-section" aria-labelledby="status-history-title">
      <div className="page-header">
        <div>
          <p className="eyebrow">Pipeline</p>
          <h2 id="status-history-title">Status history</h2>
        </div>
      </div>

      {history.length === 0
        ? <p>No status history has been added yet.</p>
        : (
          <ol className="status-timeline">
            {error && <p className="form-error" role="alert">{error}</p>}
            {[...history].reverse().map((entry, reverseIndex) => (
              <li key={entry.id}>
                <div className="timeline-marker" />
                <div>
                  <strong>{statusLabel(entry.status)}</strong>
                  <time dateTime={entry.changedAt}>
                    {formatDateTime(entry.changedAt)}
                  </time>
                  {entry.note && <p>{entry.note}</p>}
                  {entry.contacts.length > 0 && (
                    <div className="history-contacts">
                      {entry.contacts.map((contact) => (
                        <span key={contact.id}>
                          {contact.firstName} {contact.lastName ?? ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {canWrite && (
                    <div className="history-actions">
                      {reverseIndex === 0 && (
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => void deleteEntry(entry.id)}
                        >
                          Undo last change
                        </button>
                      )}
                      <button type="button" className="button-secondary" onClick={() => startEdit(entry)}>
                        Edit
                      </button>
                      <button type="button" className="button-danger" onClick={() => void deleteEntry(entry.id)}>
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

      {editingId !== null && (
        <form
          className="status-form"
          onSubmit={(event) => {
            event.preventDefault()
            void saveEntry()
          }}
        >
          <h3>Edit history entry</h3>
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
              : <p>No contacts are available for this company.</p>}
          </fieldset>
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={() => setEditingId(null)}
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

      {isFinalStatus(application.currentStatus) && (
        <p className="terminal-status-message">
          This application has a final status and cannot be changed further.
        </p>
      )}
    </section>
  )
}
