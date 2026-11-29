import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { isNotFound, problemMessage } from '../../../shared/api/http'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useAuth } from '../../auth/useAuth'
import { listContacts } from '../../contacts/contactApi'
import type { ContactResponse } from '../../contacts/contactTypes'
import {
  attachDocument,
  detachDocument,
  listApplicationDocuments,
} from '../../documents/applicationDocumentApi'
import type { DocumentResponse } from '../../documents/documentTypes'
import { listDocuments } from '../../documents/documentApi'
import {
  generateOfferSummary,
  listOfferSummaries,
} from '../../documents/summaryApi'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import { downloadDocument } from '../../documents/documentApi'
import {
  applyApplication,
  changeApplicationStatus,
  deleteApplication,
  getApplication,
  getApplicationHistory,
  deleteHistoryEntry,
  updateHistoryEntry,
  updateApplicationNextStep,
  updateApplicationNotes,
  archiveApplication,
  unarchiveApplication,
  attachContactToHistory,
  detachContactFromHistory,
} from '../applicationApi'
import type {
  ApplicationResponse,
  RecruitmentStatus,
  StatusHistoryResponse,
} from '../applicationTypes'
import { formatDateTime, fromDateTimeLocal, relativeDays, toDateTimeLocal } from '../../../shared/dates'
import {
  DOCUMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  JOB_SOURCE_LABELS,
  labelOrDash,
  SALARY_BASIS_LABELS,
  SALARY_PERIOD_LABELS,
  SENIORITY_LABELS,
  WORK_MODE_LABELS,
} from '../../../shared/labels'
import {
  isFinalStatus,
  nextStatusOptions,
  RECRUITMENT_STATUSES,
  statusLabel,
} from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { useToast } from '../../../shared/ui/useToast'
import { NextStepDialog, type NextStepDecision } from '../components/NextStepDialog'
import type { DetailsNavigationState } from '../navigationState'

export function ApplicationDetailsPage() {
  const { applicationId } = useParams()
  const numericApplicationId = Number(applicationId)
  const invalidId = !Number.isInteger(numericApplicationId)
  const { accessToken, canWrite } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Requests from other pages (quick add: AI summary, Today: apply) are carried out once per arrival
  const navigationHandled = useRef(false)
  const [application, setApplication] = useState<ApplicationResponse | null>(null)
  const [loading, setLoading] = useState(!invalidId)
  const [deleting, setDeleting] = useState(false)
  // loadError: the page could not be loaded; error: deleting or archiving failed
  const [loadError, setLoadError] = useState<unknown>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [history, setHistory] = useState<StatusHistoryResponse[]>([])
  const [contacts, setContacts] = useState<ContactResponse[]>([])
  const [nextStepOpen, setNextStepOpen] = useState(false)
  // "Mark as applied" opens the same dialog with APPLIED preselected
  const [nextStepInitialStatus, setNextStepInitialStatus] = useState<RecruitmentStatus | undefined>()
  // The button that opened the dialog gets the focus back when it closes
  const nextStepOpenerRef = useRef<HTMLElement | null>(null)
  const toast = useToast()
  const [applicationDocuments, setApplicationDocuments] = useState<DocumentResponse[]>([])
  const [libraryDocuments, setLibraryDocuments] = useState<DocumentResponse[]>([])
  const [selectedDocumentId, setSelectedDocumentId] = useState<number | ''>('')
  const [documentError, setDocumentError] = useState('')
  const [summaries, setSummaries] = useState<OfferSummaryResponse[]>([])
  const [summaryError, setSummaryError] = useState('')
  const [generatingSummary, setGeneratingSummary] = useState(false)
  const [notesDraft, setNotesDraft] = useState('')
  const [notesError, setNotesError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [editingHistoryId, setEditingHistoryId] = useState<number | null>(null)
  const [editingStatus, setEditingStatus] = useState<RecruitmentStatus>('FOUND')
  const [editingChangedAt, setEditingChangedAt] = useState('')
  const [editingNote, setEditingNote] = useState('')
  const [editingContactIds, setEditingContactIds] = useState<number[]>([])
  const [savingHistoryEntry, setSavingHistoryEntry] = useState(false)

  useEffect(() => {
    if (!accessToken || invalidId) return

    let active = true
    Promise.all([
      getApplication(numericApplicationId, accessToken),
      getApplicationHistory(numericApplicationId, accessToken),
      listApplicationDocuments(numericApplicationId, accessToken),
      listDocuments(accessToken),
      listOfferSummaries(numericApplicationId, accessToken).catch((requestError: unknown) => {
        if (isNotFound(requestError)) {
          return []
        }
        throw requestError
      }),
    ])
      .then(async ([applicationResult, historyResult, applicationDocumentsResult,
        libraryDocumentsResult, summariesResult]) => {
        if (!active) return
        setApplication(applicationResult)
        setNotesDraft(applicationResult.notes ?? '')
        setHistory(historyResult)
        setApplicationDocuments(applicationDocumentsResult)
        setLibraryDocuments(libraryDocumentsResult)
        setSummaries(summariesResult)
        const contactResult = await listContacts(accessToken, applicationResult.companyId)
        if (active) setContacts(contactResult)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setLoadError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, invalidId, numericApplicationId, reloadKey])

  function retry() {
    setLoadError(null)
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  async function handleDelete() {
    if (!accessToken || !application) return
    if (!window.confirm(`Delete "${application.position}"?`)) return

    setDeleting(true)
    setError('')

    try {
      await deleteApplication(application.id, accessToken)
      navigate('/applications')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to delete the application.'))
    } finally {
      setDeleting(false)
    }
  }

  function openNextStep(initialStatus?: RecruitmentStatus) {
    nextStepOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setNextStepInitialStatus(initialStatus)
    setNextStepOpen(true)
  }

  function closeNextStep() {
    setNextStepOpen(false)
    // The dialog is unmounted, so bring focus back to the button that opened it (if it is still there: after
    // applying, "Mark as applied" disappears)
    requestAnimationFrame(() => {
      const opener = nextStepOpenerRef.current
      if (opener?.isConnected) opener.focus()
    })
  }

  /**
   * FOUND -> APPLIED through /apply: the APPLIED entry and the sent documents in one transaction. Returns the new
   * history entry (to undo it) and the documents this call attached (the others were attached before).
   */
  async function applyThroughEndpoint(applicationId: number, decision: NextStepDecision, token: string) {
    const attachedBefore = applicationDocuments.map((document) => document.id)
    const documentIds = (decision.documentIds ?? []).filter((id) => !attachedBefore.includes(id))
    await applyApplication(applicationId, {
      appliedAt: decision.changedAt,
      documentIds,
      note: decision.note,
    }, token)
    // /apply returns the application, so the new entry comes from the history (there is one APPLIED: from FOUND)
    const entries = await getApplicationHistory(applicationId, token)
    const entry = entries.find((item: StatusHistoryResponse) => item.status === 'APPLIED')
    if (!entry) throw new Error('The APPLIED entry was not found after applying.')
    return { entry, attachedDocumentIds: documentIds }
  }

  /** Runs the dialog's decision; throws if the status change fails, so the dialog can show why. */
  async function handleNextStep(decision: NextStepDecision) {
    if (!accessToken || !application) return
    const applicationId = application.id
    const previousNextStep = { nextStepAt: application.nextStepAt, nextStepNote: application.nextStepNote }

    const applying = decision.documentIds !== null
    let entry: StatusHistoryResponse
    let attachedDocumentIds: number[] = []
    if (applying) {
      ({ entry, attachedDocumentIds } = await applyThroughEndpoint(applicationId, decision, accessToken))
    } else {
      entry = await changeApplicationStatus(applicationId, {
        status: decision.status,
        changedAt: decision.changedAt,
        note: decision.note,
        contactIds: decision.contactIds,
      }, accessToken)
    }

    // The status is saved; the follow-ups are best effort and reported, but no longer block
    let followUpError = ''
    let nextStepChanged = false
    let archived = false
    try {
      if (applying) {
        // /apply takes no contacts: link them to the new entry
        await Promise.all(decision.contactIds.map((contactId) =>
          attachContactToHistory(applicationId, entry.id, contactId, accessToken)))
      }
      if (decision.nextStep) {
        await updateApplicationNextStep(applicationId, decision.nextStep, accessToken)
        nextStepChanged = true
      }
      if (decision.archive) {
        await archiveApplication(applicationId, accessToken)
        archived = true
      }
    } catch (requestError) {
      followUpError = problemMessage(requestError, 'Some changes were not saved.')
    }

    await Promise.all([reloadApplicationAndHistory(), reloadApplicationDocuments()]).catch(() => undefined)
    closeNextStep()

    async function undo() {
      if (!accessToken) return
      try {
        // Deleting the entry also recomputes the status and clears dateApplied
        await deleteHistoryEntry(applicationId, entry.id, accessToken)
        // Only what this step attached; documents attached before stay
        await Promise.all(attachedDocumentIds.map((documentId) =>
          detachDocument(applicationId, documentId, accessToken)))
        if (nextStepChanged) await updateApplicationNextStep(applicationId, previousNextStep, accessToken)
        if (archived) await unarchiveApplication(applicationId, accessToken)
        toast.show({ message: 'Status change undone' })
      } catch (requestError) {
        toast.show({ message: problemMessage(requestError, 'Unable to undo the status change.') })
      } finally {
        await Promise.all([reloadApplicationAndHistory(), reloadApplicationDocuments()]).catch(() => undefined)
      }
    }

    const sent = libraryDocuments.filter((document) => attachedDocumentIds.includes(document.id))
    const moved = applying
      ? `Marked as applied${sent.length > 0 ? ` · sent ${sent.map((document) => document.name).join(', ')}` : ''}`
      : `Moved to ${statusLabel(decision.status)}${archived ? ' and archived' : ''}`
    toast.show({
      message: followUpError ? `${moved}. ${followUpError}` : moved,
      action: { label: 'Undo', onAction: () => void undo() },
    })
  }

  async function handleAttachDocument() {
    if (!accessToken || !application || selectedDocumentId === '') return
    setDocumentError('')

    try {
      await attachDocument(application.id, selectedDocumentId, accessToken)
      const attached = libraryDocuments.find((document) => document.id === selectedDocumentId)
      if (attached) {
        setApplicationDocuments((current) => [...current, attached])
      }
      setSelectedDocumentId('')
    } catch (requestError) {
      setDocumentError(problemMessage(requestError, 'Unable to attach the document.'))
    }
  }

  async function handleDetachDocument(documentId: number) {
    if (!accessToken || !application) return
    setDocumentError('')

    try {
      await detachDocument(application.id, documentId, accessToken)
      setApplicationDocuments((current) => current.filter((document) => document.id !== documentId))
    } catch (requestError) {
      setDocumentError(problemMessage(requestError, 'Unable to detach the document.'))
    }
  }

  /**
   * Generates an AI summary. With announce (after quick add) the progress and the result also come as toasts,
   * because the summaries section is far down the page.
   */
  async function handleGenerateSummary(announce = false) {
    if (!accessToken || !application) return
    setGeneratingSummary(true)
    setSummaryError('')
    if (announce) toast.show({ message: 'Generating an AI summary of the description...' })

    try {
      const summary = await generateOfferSummary(application.id, accessToken)
      setSummaries((current) => [summary, ...current])
      if (announce) {
        toast.show({
          message: 'AI summary ready',
          action: {
            label: 'Show',
            onAction: () => document.getElementById('summaries-title')?.scrollIntoView({ behavior: 'smooth' }),
          },
        })
      }
    } catch (requestError) {
      const message = problemMessage(requestError, 'Unable to generate the summary.')
      setSummaryError(message)
      if (announce) toast.show({ message: `AI summary failed: ${message}` })
    } finally {
      setGeneratingSummary(false)
    }
  }

  useEffect(() => {
    const state = location.state as DetailsNavigationState | null
    if (!state?.generateSummary && !state?.openApply) return
    if (!application || !canWrite || navigationHandled.current) return
    navigationHandled.current = true
    // Drop the request from the history entry, so a reload or coming back does not repeat it
    navigate(location.pathname, { replace: true, state: null })
    if (state.generateSummary) void handleGenerateSummary(true)
    // Only a FOUND application can be applied; otherwise (applied meanwhile) the page just opens
    if (state.openApply && application.currentStatus === 'FOUND') openNextStep('APPLIED')
    // The handlers read the current application; the effect only has to run when it is loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application, canWrite, location.pathname, location.state, navigate])

  async function reloadApplicationDocuments() {
    if (!accessToken || !application) return
    setApplicationDocuments(await listApplicationDocuments(application.id, accessToken))
  }

  async function reloadApplicationAndHistory() {
    if (!accessToken || !application) return
    const [applicationResult, historyResult] = await Promise.all([
      getApplication(application.id, accessToken),
      getApplicationHistory(application.id, accessToken),
    ])
    setApplication(applicationResult)
    setNotesDraft(applicationResult.notes ?? '')
    setHistory(historyResult)
  }

  async function handleSaveNotes() {
    if (!accessToken || !application) return
    setNotesError('')
    try {
      const result = await updateApplicationNotes(
        application.id,
        notesDraft,
        accessToken,
      )
      setApplication(result)
      setNotesDraft(result.notes ?? '')
    } catch (requestError) {
      setNotesError(problemMessage(requestError, 'Unable to update notes.'))
    }
  }

  async function handleArchive() {
    if (!accessToken || !application) return
    setError('')
    try {
      const result = application.archived
        ? await unarchiveApplication(application.id, accessToken)
        : await archiveApplication(application.id, accessToken)
      setApplication(result)
      setNotesDraft(result.notes ?? '')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to change archive state.'))
    }
  }

  function startHistoryEdit(entry: StatusHistoryResponse) {
    setEditingHistoryId(entry.id)
    setEditingStatus(entry.status)
    setEditingChangedAt(toDateTimeLocal(entry.changedAt))
    setEditingNote(entry.note ?? '')
    setEditingContactIds(entry.contacts.map((contact) => contact.id))
  }

  async function handleSaveHistoryEntry() {
    if (!accessToken || !application || editingHistoryId === null) return
    setHistoryError('')
    setSavingHistoryEntry(true)
    try {
      const currentEntry = history.find((entry) => entry.id === editingHistoryId)
      if (!currentEntry) {
        throw new Error('The history entry is no longer available. Reload the page.')
      }

      await updateHistoryEntry(application.id, editingHistoryId, {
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
          attachContactToHistory(application.id, editingHistoryId, contactId, accessToken)),
        ...detachIds.map((contactId) =>
          detachContactFromHistory(application.id, editingHistoryId, contactId, accessToken)),
      ])
      const failedUpdate = contactUpdates.find((result) => result.status === 'rejected')
      if (failedUpdate?.status === 'rejected') throw failedUpdate.reason

      await reloadApplicationAndHistory()
      setEditingHistoryId(null)
    } catch (requestError) {
      setHistoryError(problemMessage(
        requestError,
        requestError instanceof Error ? requestError.message : 'Unable to edit the history entry.',
      ))
      try {
        await reloadApplicationAndHistory()
      } catch {
        setHistoryError((current) =>
          `${current} Changes may be partially saved; reload the page to see the latest state.`,
        )
      }
    } finally {
      setSavingHistoryEntry(false)
    }
  }

  async function handleDeleteHistoryEntry(entryId: number) {
    if (!accessToken || !application) return
    if (!window.confirm('Undo this history entry?')) return
    setHistoryError('')
    try {
      await deleteHistoryEntry(application.id, entryId, accessToken)
      await reloadApplicationAndHistory()
    } catch (requestError) {
      setHistoryError(problemMessage(requestError, 'Unable to delete the history entry.'))
    }
  }

  if (invalidId) {
    return (
      <section className="content-card">
        <h1>Invalid application</h1>
        <Link className="button-secondary" to="/applications">Back to applications</Link>
      </section>
    )
  }

  const editingEntry = history.find((entry) => entry.id === editingHistoryId)
  const editableContacts = [
    ...contacts,
    ...(editingEntry?.contacts ?? []),
  ].filter((contact, index, allContacts) =>
    allContacts.findIndex((candidate) => candidate.id === contact.id) === index)

  return (
    <section className="content-card">
      <Link className="back-link" to="/applications">Back to applications</Link>
      {loading && <div className="detail-state"><LoadingState label="Loading application" /></div>}
      {loadError != null && (
        <div className="detail-state">
          {isNotFound(loadError) ? (
            <ErrorState title="Application not found" message="It may have been deleted." />
          ) : (
            <ErrorState message={problemMessage(loadError, 'Unable to load the application.')} onRetry={retry} />
          )}
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}

      {application && (
        <>
          <div className="page-header detail-header">
            <div>
              <p className="eyebrow">{application.companyName}</p>
              <h1>{application.position}</h1>
            </div>
            {canWrite && (
              <div className="header-actions">
                <Link className="button-secondary" to={`/applications/${application.id}/edit`}>
                  Edit
                </Link>
                {nextStatusOptions(application.currentStatus).length > 0 && (
                  <button
                    type="button"
                    // In FOUND, applying is the usual next step and gets the main button
                    className={application.currentStatus === 'FOUND' ? 'button-secondary' : 'button-primary'}
                    onClick={() => openNextStep()}
                  >
                    Next step
                  </button>
                )}
                {application.currentStatus === 'FOUND' && (
                  <button type="button" className="button-primary" onClick={() => openNextStep('APPLIED')}>
                    Mark as applied
                  </button>
                )}
              </div>
            )}
          </div>

          {nextStepOpen && (
            <NextStepDialog
              application={application}
              contacts={contacts}
              documents={libraryDocuments}
              attachedDocumentIds={applicationDocuments.map((document) => document.id)}
              initialStatus={nextStepInitialStatus}
              onSubmit={handleNextStep}
              onClose={closeNextStep}
            />
          )}

          {application.archived && (
            <div className="archived-bar" role="note">
              <p>
                <strong>This application is archived.</strong>{' '}
                It is hidden from the Active list; you can still read and change it.
              </p>
              {canWrite && (
                <button type="button" className="button-secondary" onClick={() => void handleArchive()}>
                  Restore
                </button>
              )}
            </div>
          )}

          <StatusBadge status={application.currentStatus} />

          <p className="next-step-summary">
            <strong>Next step:</strong>
            {application.nextStepAt || application.nextStepNote ? (
              <>
                {application.nextStepNote && <span>{application.nextStepNote}</span>}
                {application.nextStepAt && (
                  <time dateTime={application.nextStepAt}>
                    {formatDateTime(application.nextStepAt)}{' '}
                    <span className="muted">({relativeDays(application.nextStepAt)})</span>
                  </time>
                )}
              </>
            ) : (
              <span className="muted">None planned</span>
            )}
          </p>

          <dl className="company-details application-details">
            <div><dt>Source</dt><dd>{JOB_SOURCE_LABELS[application.source]}</dd></div>
            <div><dt>Location</dt><dd>{application.location || '-'}</dd></div>
            <div><dt>Work mode</dt><dd>{labelOrDash(WORK_MODE_LABELS, application.workMode)}</dd></div>
            <div><dt>Employment</dt><dd>{labelOrDash(EMPLOYMENT_TYPE_LABELS, application.employmentType)}</dd></div>
            <div><dt>Seniority</dt><dd>{labelOrDash(SENIORITY_LABELS, application.seniorityLevel)}</dd></div>
            <div>
              <dt>Offer URL</dt>
              <dd>
                {application.offerUrl
                  ? <a href={application.offerUrl} target="_blank" rel="noreferrer">{application.offerUrl}</a>
                  : '-'}
              </dd>
            </div>
            <div><dt>Date found</dt><dd>{application.dateFound}</dd></div>
            <div><dt>Date applied</dt><dd>{application.dateApplied || '-'}</dd></div>
            <div><dt>Deadline</dt><dd>{application.deadline || '-'}</dd></div>
            <div>
              <dt>Salary</dt>
              <dd>
                {application.salary
                  ? `${application.salary.min ?? '-'} - ${application.salary.max ?? '-'} ${application.salary.currency ?? ''} ${application.salary.period ? SALARY_PERIOD_LABELS[application.salary.period] : ''} ${application.salary.basis ? SALARY_BASIS_LABELS[application.salary.basis] : ''}`
                  : '-'}
              </dd>
            </div>
            <div><dt>Description</dt><dd>{application.rawDescription || '-'}</dd></div>
          </dl>

          <section className="pipeline-section" aria-labelledby="application-notes-title">
            <div className="page-header">
              <div>
                <p className="eyebrow">Notes</p>
                <h2 id="application-notes-title">Application notes</h2>
              </div>
              {canWrite && (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void handleArchive()}
                >
                  {application.archived ? 'Unarchive' : 'Archive'}
                </button>
              )}
            </div>
            {notesError && <p className="form-error" role="alert">{notesError}</p>}
            {canWrite ? (
              <div className="notes-editor">
                <textarea
                  value={notesDraft}
                  onChange={(event) => setNotesDraft(event.target.value)}
                  rows={5}
                  placeholder="Private notes about this application"
                />
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => void handleSaveNotes()}
                >
                  Save notes
                </button>
              </div>
            ) : (
              <p>{application.notes || '-'}</p>
            )}
          </section>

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
                  {historyError && <p className="form-error" role="alert">{historyError}</p>}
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
                                onClick={() => void handleDeleteHistoryEntry(entry.id)}
                              >
                                Undo last change
                              </button>
                            )}
                            <button
                              type="button"
                              className="button-secondary"
                              onClick={() => startHistoryEdit(entry)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="button-danger"
                              onClick={() => void handleDeleteHistoryEntry(entry.id)}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}

            {editingHistoryId !== null && (
              <form
                className="status-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleSaveHistoryEntry()
                }}
              >
                <h3>Edit history entry</h3>
                {historyError && <p className="form-error" role="alert">{historyError}</p>}
                <div className="form-grid">
                  <label>
                    Status
                    <select
                      value={editingStatus}
                      onChange={(event) =>
                        setEditingStatus(event.target.value as RecruitmentStatus)}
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
                          disabled={savingHistoryEntry}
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
                    onClick={() => setEditingHistoryId(null)}
                    disabled={savingHistoryEntry}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button-primary" disabled={savingHistoryEntry}>
                    {savingHistoryEntry ? 'Saving...' : 'Save entry'}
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

          <section className="pipeline-section" aria-labelledby="documents-title">
            <div className="page-header">
              <div>
                <p className="eyebrow">Documents</p>
                <h2 id="documents-title">Attached documents</h2>
              </div>
            </div>

            {documentError && <p className="form-error" role="alert">{documentError}</p>}

            {applicationDocuments.length === 0
              ? <p>No documents are attached to this application.</p>
              : (
                <div className="application-list">
                  {applicationDocuments.map((document) => (
                    <article className="document-row" key={document.id}>
                      <div>
                        <strong>{document.name}</strong>
                        <span>{DOCUMENT_TYPE_LABELS[document.type]}</span>
                      </div>
                      <div className="document-actions">
                        {document.hasFile && (
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => {
                              if (accessToken) {
                                void downloadDocument(document, accessToken)
                              }
                            }}
                          >
                            Download
                          </button>
                        )}
                        {canWrite && (
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => void handleDetachDocument(document.id)}
                          >
                            Detach
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

            {canWrite && (
              <div className="attach-document">
                <label>
                  Document
                  <select
                    value={selectedDocumentId}
                    onChange={(event) => setSelectedDocumentId(
                      event.target.value ? Number(event.target.value) : '',
                    )}
                  >
                    <option value="">Select document</option>
                    {libraryDocuments
                      .filter((document) => !document.archived)
                      .filter((document) => !applicationDocuments.some(
                        (attached) => attached.id === document.id,
                      ))
                      .map((document) => (
                        <option key={document.id} value={document.id}>
                          {document.name} ({DOCUMENT_TYPE_LABELS[document.type]})
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="button-primary"
                  disabled={selectedDocumentId === ''}
                  onClick={() => void handleAttachDocument()}
                >
                  Attach
                </button>
              </div>
            )}
          </section>

          <section className="pipeline-section" aria-labelledby="summaries-title">
            <div className="page-header">
              <div>
                <p className="eyebrow">AI</p>
                <h2 id="summaries-title">Offer summaries</h2>
              </div>
              {canWrite && (
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => void handleGenerateSummary()}
                  disabled={generatingSummary}
                >
                  {generatingSummary ? 'Generating...' : 'Generate summary'}
                </button>
              )}
            </div>

            {summaryError && <p className="form-error" role="alert">{summaryError}</p>}

            {summaries.length === 0
              ? <p>No AI summaries have been generated yet.</p>
              : (
                <div className="summary-list">
                  {[...summaries].map((summary) => (
                    <article className="summary-card" key={summary.id}>
                      <div className="summary-meta">
                        <strong>{summary.modelUsed}</strong>
                        <time dateTime={summary.generatedAt}>
                          {formatDateTime(summary.generatedAt)}
                        </time>
                      </div>
                      <p>{summary.summaryText}</p>
                    </article>
                  ))}
                </div>
              )}
          </section>

          {canWrite && (
            <button
              type="button"
              className="button-danger"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete application'}
            </button>
          )}
        </>
      )}
    </section>
  )
}
