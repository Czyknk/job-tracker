import { useEffect, useRef, useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { statusLabel } from '../../../shared/status/status'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { detachDocument } from '../../documents/applicationDocumentApi'
import {
  applyApplication,
  archiveApplication,
  attachContactToHistory,
  changeApplicationStatus,
  deleteHistoryEntry,
  getApplicationHistory,
  unarchiveApplication,
  updateApplicationNextStep,
} from '../applicationApi'
import type { RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'
import type { NextStepDecision } from '../components/NextStepDialog'
import type { ApplicationDetails } from './useApplicationDetails'

export interface StatusActions {
  nextStepOpen: boolean
  /** The status preselected in the dialog ("Mark as applied" opens it with APPLIED). */
  nextStepInitialStatus: RecruitmentStatus | undefined
  openNextStep: (initialStatus?: RecruitmentStatus) => void
  closeNextStep: () => void
  /** Runs the dialog's decision; throws if the status change fails, so the dialog can show why. */
  handleNextStep: (decision: NextStepDecision) => Promise<void>
}

/**
 * The Next step dialog and what it does: a status change (or applying through /apply), the follow-ups (contacts,
 * the planned next step, archiving), and an Undo toast that reverts exactly those.
 */
export function useStatusActions(details: ApplicationDetails): StatusActions {
  const { accessToken } = useAuth()
  const toast = useToast()
  const [nextStepOpen, setNextStepOpen] = useState(false)
  const [nextStepInitialStatus, setNextStepInitialStatus] = useState<RecruitmentStatus | undefined>()
  // The button that opened the dialog gets the focus back when it closes
  const nextStepOpenerRef = useRef<HTMLElement | null>(null)
  const { application, applicationDocuments, libraryDocuments, reloadApplicationAndHistory, reloadApplicationDocuments } = details

  function openNextStep(initialStatus?: RecruitmentStatus) {
    nextStepOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setNextStepInitialStatus(initialStatus)
    setNextStepOpen(true)
  }

  // Once the dialog has unmounted, bring focus back to the button that opened it (if it is still there: after
  // applying, "Mark as applied" disappears)
  useEffect(() => {
    if (nextStepOpen) return
    const opener = nextStepOpenerRef.current
    nextStepOpenerRef.current = null
    if (opener?.isConnected) opener.focus()
  }, [nextStepOpen])

  function closeNextStep() {
    setNextStepOpen(false)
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

  return { nextStepOpen, nextStepInitialStatus, openNextStep, closeNextStep, handleNextStep }
}
