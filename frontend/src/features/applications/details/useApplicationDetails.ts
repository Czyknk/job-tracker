import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { isNotFound } from '../../../shared/api/http'
import { useAuth } from '../../auth/useAuth'
import { listContacts } from '../../contacts/contactApi'
import type { ContactResponse } from '../../contacts/contactTypes'
import { listApplicationDocuments } from '../../documents/applicationDocumentApi'
import { listDocuments } from '../../documents/documentApi'
import type { DocumentResponse } from '../../documents/documentTypes'
import { listOfferSummaries } from '../../documents/summaryApi'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import { getApplication, getApplicationHistory } from '../applicationApi'
import type { ApplicationResponse, StatusHistoryResponse } from '../applicationTypes'

/** Everything the details page shows, with the setters and reloads the sections need after a change. */
export interface ApplicationDetails {
  application: ApplicationResponse | null
  setApplication: Dispatch<SetStateAction<ApplicationResponse | null>>
  history: StatusHistoryResponse[]
  /** The contacts of the application's company. */
  contacts: ContactResponse[]
  applicationDocuments: DocumentResponse[]
  setApplicationDocuments: Dispatch<SetStateAction<DocumentResponse[]>>
  /** The active document library (for attaching and applying). */
  libraryDocuments: DocumentResponse[]
  summaries: OfferSummaryResponse[]
  setSummaries: Dispatch<SetStateAction<OfferSummaryResponse[]>>
  loading: boolean
  /** Why the page could not be loaded (kept as the error, so a 404 can be told apart). */
  loadError: unknown
  retry: () => void
  /** After a status change: the backend recomputes the status and dates, and the history changed. */
  reloadApplicationAndHistory: () => Promise<void>
  reloadApplicationDocuments: () => Promise<void>
}

/** Loads one application with its history, documents, summaries and company contacts. */
export function useApplicationDetails(applicationId: number, enabled: boolean): ApplicationDetails {
  const { accessToken } = useAuth()
  const [application, setApplication] = useState<ApplicationResponse | null>(null)
  const [history, setHistory] = useState<StatusHistoryResponse[]>([])
  const [contacts, setContacts] = useState<ContactResponse[]>([])
  const [applicationDocuments, setApplicationDocuments] = useState<DocumentResponse[]>([])
  const [libraryDocuments, setLibraryDocuments] = useState<DocumentResponse[]>([])
  const [summaries, setSummaries] = useState<OfferSummaryResponse[]>([])
  const [loading, setLoading] = useState(enabled)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken || !enabled) return

    let active = true
    Promise.all([
      getApplication(applicationId, accessToken),
      getApplicationHistory(applicationId, accessToken),
      listApplicationDocuments(applicationId, accessToken),
      listDocuments(accessToken),
      listOfferSummaries(applicationId, accessToken).catch((requestError: unknown) => {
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
        setHistory(historyResult)
        setApplicationDocuments(applicationDocumentsResult)
        setLibraryDocuments(libraryDocumentsResult)
        setSummaries(summariesResult)
        const contactResult = await listContacts(accessToken, applicationResult.companyId)
        if (active) setContacts(contactResult)
      })
      .catch((requestError: unknown) => {
        if (active) setLoadError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, applicationId, enabled, reloadKey])

  const retry = useCallback(() => {
    setLoadError(null)
    setLoading(true)
    setReloadKey((current) => current + 1)
  }, [])

  const reloadApplicationAndHistory = useCallback(async () => {
    if (!accessToken) return
    const [applicationResult, historyResult] = await Promise.all([
      getApplication(applicationId, accessToken),
      getApplicationHistory(applicationId, accessToken),
    ])
    setApplication(applicationResult)
    setHistory(historyResult)
  }, [accessToken, applicationId])

  const reloadApplicationDocuments = useCallback(async () => {
    if (!accessToken) return
    setApplicationDocuments(await listApplicationDocuments(applicationId, accessToken))
  }, [accessToken, applicationId])

  return {
    application,
    setApplication,
    history,
    contacts,
    applicationDocuments,
    setApplicationDocuments,
    libraryDocuments,
    summaries,
    setSummaries,
    loading,
    loadError,
    retry,
    reloadApplicationAndHistory,
    reloadApplicationDocuments,
  }
}
