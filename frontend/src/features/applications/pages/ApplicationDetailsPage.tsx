import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { isNotFound, problemMessage } from '../../../shared/api/http'
import { FormError } from '../../../shared/ui/FormField'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { Tabs, type TabItem } from '../../../shared/ui/Tabs'
import { useMediaQuery } from '../../../shared/ui/useMediaQuery'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import { archiveApplication, deleteApplication, unarchiveApplication } from '../applicationApi'
import { NextStepDialog } from '../components/NextStepDialog'
import { CompanyContactsSection } from '../details/CompanyContactsSection'
import { DetailsHeader } from '../details/DetailsHeader'
import { DocumentsSection } from '../details/DocumentsSection'
import { NotesSection } from '../details/NotesSection'
import { OverviewSection } from '../details/OverviewSection'
import { PipelineSection } from '../details/PipelineSection'
import { SummariesSection } from '../details/SummariesSection'
import { useApplicationDetails } from '../details/useApplicationDetails'
import { useStatusActions } from '../details/useStatusActions'
import { SUMMARIES_TITLE_ID, useSummaryGeneration } from '../details/useSummaryGeneration'
import { useSummaryVersions } from '../details/useSummaryVersions'
import type { DetailsNavigationState } from '../navigationState'
import styles from './ApplicationDetailsPage.module.css'

type DetailsTab = 'overview' | 'pipeline' | 'prepare' | 'documents'

const DETAILS_TABS: DetailsTab[] = ['overview', 'pipeline', 'prepare', 'documents']

/** The tab in the URL (?tab=pipeline), so reload, back and links keep it; anything unknown is the overview. */
function parseTab(value: string | null): DetailsTab {
  return DETAILS_TABS.includes(value as DetailsTab) ? value as DetailsTab : 'overview'
}

export function ApplicationDetailsPage() {
  const { applicationId } = useParams()
  const numericApplicationId = Number(applicationId)
  const invalidId = !Number.isInteger(numericApplicationId)
  const { accessToken, canWrite } = useAuth()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = parseTab(searchParams.get('tab'))
  // Tabs from the sidebar width on; on a phone every section is stacked
  const wide = useMediaQuery('(min-width: 900px)')
  const details = useApplicationDetails(numericApplicationId, !invalidId)
  const statusActions = useStatusActions(details)
  const summaryGeneration = useSummaryGeneration(details, showSummaries)
  const summaryVersions = useSummaryVersions(details)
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

  function selectTab(next: DetailsTab) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (next === 'overview') params.delete('tab')
      else params.set('tab', next)
      return params
    }, { replace: true })
  }

  function showSummaries() {
    selectTab('prepare')
    // After the Prepare tab has rendered
    requestAnimationFrame(() => {
      document.getElementById(SUMMARIES_TITLE_ID)?.scrollIntoView({ behavior: 'smooth' })
    })
  }

  async function handleDelete() {
    if (!accessToken || !application) return
    const confirmed = await confirm({
      title: `Delete "${application.position}"?`,
      // The database deletes the history and summaries with it; documents only lose the link and stay in the library
      message: 'Its history, notes and summaries go with it; attached documents stay in the library. This cannot '
        + 'be undone. To keep it out of the way instead, archive it.',
      confirmLabel: 'Delete application',
      danger: true,
    })
    if (!confirmed) return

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

  // The sections: tabs on a wide screen, stacked on a phone
  const sections: TabItem<DetailsTab>[] = application === null ? [] : [
    {
      id: 'overview',
      label: 'Overview',
      content: (
        <OverviewSection
          application={application}
          summary={summaryVersions.current}
          // Stacked on a phone, there is no Prepare tab to name
          openSummaryLabel={wide ? 'Open in Prepare' : 'All summary versions'}
          onOpenSummary={showSummaries}
          canWrite={canWrite}
        />
      ),
    },
    {
      id: 'pipeline',
      label: 'Pipeline',
      count: details.history.length,
      content: (
        <PipelineSection
          application={application}
          history={details.history}
          contacts={details.contacts}
          canWrite={canWrite}
          onChanged={details.reloadApplicationAndHistory}
        />
      ),
    },
    {
      id: 'prepare',
      label: 'Prepare',
      content: (
        <>
          <NotesSection
            // A new draft whenever the saved notes change
            key={application.notes ?? ''}
            application={application}
            canWrite={canWrite}
            onSaved={setApplication}
          />
          <SummariesSection
            application={application}
            versions={summaryVersions}
            generation={summaryGeneration}
            canWrite={canWrite}
          />
          <CompanyContactsSection
            companyId={application.companyId}
            companyName={application.companyName}
            contacts={details.contacts}
            canWrite={canWrite}
          />
        </>
      ),
    },
    {
      id: 'documents',
      label: 'Documents',
      count: details.applicationDocuments.length,
      content: (
        <DocumentsSection
          application={application}
          applicationDocuments={details.applicationDocuments}
          setApplicationDocuments={details.setApplicationDocuments}
          libraryDocuments={details.libraryDocuments}
          canWrite={canWrite}
        />
      ),
    },
  ]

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
      <FormError message={error} />

      {application && (
        <>
          <DetailsHeader
            application={application}
            history={details.history}
            canWrite={canWrite}
            deleting={deleting}
            onNextStep={statusActions.openNextStep}
            onToggleArchive={() => void handleArchive()}
            onDelete={() => void handleDelete()}
            onApplicationChange={setApplication}
          />

          {statusActions.nextStepOpen && (
            <NextStepDialog
              application={application}
              contacts={details.contacts}
              documents={details.libraryDocuments}
              attachedDocumentIds={details.applicationDocuments.map((document) => document.id)}
              initialStatus={statusActions.nextStepInitialStatus}
              history={details.history}
              onSubmit={statusActions.handleNextStep}
              onClose={statusActions.closeNextStep}
            />
          )}

          {application.archived && (
            <div className={styles.archivedBar} role="note">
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

          {wide
            ? <Tabs label="Application sections" tabs={sections} selected={tab} onSelect={selectTab} />
            // Stacked on a phone; every section brings its own heading
            : sections.map((section) => <div key={section.id}>{section.content}</div>)}
        </>
      )}
    </section>
  )
}
