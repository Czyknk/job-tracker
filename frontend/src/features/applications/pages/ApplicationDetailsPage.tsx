import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { isNotFound, problemMessage } from '../../../shared/api/http'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useAuth } from '../../auth/useAuth'
import { archiveApplication, deleteApplication, unarchiveApplication } from '../applicationApi'
import { NextStepDialog } from '../components/NextStepDialog'
import { DetailsHeader } from '../details/DetailsHeader'
import { DocumentsSection } from '../details/DocumentsSection'
import { NotesSection } from '../details/NotesSection'
import { OverviewSection } from '../details/OverviewSection'
import { PipelineSection } from '../details/PipelineSection'
import { SummariesSection } from '../details/SummariesSection'
import { useApplicationDetails } from '../details/useApplicationDetails'
import { useStatusActions } from '../details/useStatusActions'
import { useSummaryGeneration } from '../details/useSummaryGeneration'
import type { DetailsNavigationState } from '../navigationState'

export function ApplicationDetailsPage() {
  const { applicationId } = useParams()
  const numericApplicationId = Number(applicationId)
  const invalidId = !Number.isInteger(numericApplicationId)
  const { accessToken, canWrite } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const details = useApplicationDetails(numericApplicationId, !invalidId)
  const statusActions = useStatusActions(details)
  const summaryGeneration = useSummaryGeneration(details)
  const { application, setApplication } = details
  // Requests from other pages (quick add: AI summary, Today: apply) are carried out once per arrival
  const navigationHandled = useRef(false)
  // Deleting or archiving failed
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const state = location.state as DetailsNavigationState | null
    if (!state?.generateSummary && !state?.openApply) return
    if (!application || !canWrite || navigationHandled.current) return
    navigationHandled.current = true
    // Drop the request from the history entry, so a reload or coming back does not repeat it
    navigate(location.pathname, { replace: true, state: null })
    if (state.generateSummary) void summaryGeneration.generate(true)
    // Only a FOUND application can be applied; otherwise (applied meanwhile) the page just opens
    if (state.openApply && application.currentStatus === 'FOUND') statusActions.openNextStep('APPLIED')
    // The handlers read the current application; the effect only has to run when it is loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application, canWrite, location.pathname, location.state, navigate])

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

  async function handleArchive() {
    if (!accessToken || !application) return
    setError('')
    try {
      setApplication(application.archived
        ? await unarchiveApplication(application.id, accessToken)
        : await archiveApplication(application.id, accessToken))
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to change archive state.'))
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

  return (
    <section className="content-card">
      <Link className="back-link" to="/applications">Back to applications</Link>
      {details.loading && <div className="detail-state"><LoadingState label="Loading application" /></div>}
      {details.loadError != null && (
        <div className="detail-state">
          {isNotFound(details.loadError) ? (
            <ErrorState title="Application not found" message="It may have been deleted." />
          ) : (
            <ErrorState
              message={problemMessage(details.loadError, 'Unable to load the application.')}
              onRetry={details.retry}
            />
          )}
        </div>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}

      {application && (
        <>
          <DetailsHeader application={application} canWrite={canWrite} onNextStep={statusActions.openNextStep} />

          {statusActions.nextStepOpen && (
            <NextStepDialog
              application={application}
              contacts={details.contacts}
              documents={details.libraryDocuments}
              attachedDocumentIds={details.applicationDocuments.map((document) => document.id)}
              initialStatus={statusActions.nextStepInitialStatus}
              onSubmit={statusActions.handleNextStep}
              onClose={statusActions.closeNextStep}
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

          <OverviewSection application={application} />

          <NotesSection
            // A new draft whenever the saved notes change
            key={application.notes ?? ''}
            application={application}
            canWrite={canWrite}
            onSaved={setApplication}
            onToggleArchive={() => void handleArchive()}
          />

          <PipelineSection
            application={application}
            history={details.history}
            contacts={details.contacts}
            canWrite={canWrite}
            onChanged={details.reloadApplicationAndHistory}
          />

          <DocumentsSection
            application={application}
            applicationDocuments={details.applicationDocuments}
            setApplicationDocuments={details.setApplicationDocuments}
            libraryDocuments={details.libraryDocuments}
            canWrite={canWrite}
          />

          <SummariesSection summaries={details.summaries} generation={summaryGeneration} canWrite={canWrite} />

          {canWrite && (
            <button
              type="button"
              className="button-danger"
              onClick={() => void handleDelete()}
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
