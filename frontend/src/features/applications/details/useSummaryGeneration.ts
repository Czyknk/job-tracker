import { useState } from 'react'
import { isAiUnavailable, problemMessage } from '../../../shared/api/http'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { generateOfferSummary } from '../../documents/summaryApi'
import { readSavedSummaryLanguage, saveSummaryLanguage } from './summaryLanguages'
import type { ApplicationDetails } from './useApplicationDetails'

/** The id of the summaries heading, which "Show" in the toast scrolls to. */
export const SUMMARIES_TITLE_ID = 'summaries-title'

/** Shown instead of an error when the server has no AI provider. */
export const SUMMARIES_UNAVAILABLE_MESSAGE = 'AI summaries are not set up on this server.'

export interface SummaryGeneration {
  generating: boolean
  error: string
  /** The server has no AI provider: Generate stays off and a neutral note replaces the error. */
  unavailable: boolean
  /** BCP 47 tag the next summary is written in; remembered on this device, quick add uses it too. */
  language: string
  setLanguage: (tag: string) => void
  /**
   * Generates an AI summary. With announce (after quick add) the progress and errors also come as toasts,
   * because the user did not press anything on this page. The result always does, since generating takes a
   * while and the user may have moved on.
   */
  generate: (announce?: boolean) => Promise<void>
}

/**
 * @param showSummaries brings the summaries into view ("Show" in the toast); on desktop they are on the Prepare
 * tab, so the page switches to it first
 */
export function useSummaryGeneration(details: ApplicationDetails, showSummaries: () => void): SummaryGeneration {
  const { accessToken } = useAuth()
  const toast = useToast()
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [language, setLanguageState] = useState(readSavedSummaryLanguage)
  const { application, summaries, setSummaries } = details

  async function generate(announce = false) {
    if (!accessToken || !application) return
    setGenerating(true)
    setError('')
    if (announce) toast.show({ message: 'Generating an AI summary of the description...' })

    try {
      const summary = await generateOfferSummary(application.id, accessToken, language)
      setSummaries((current) => [summary, ...current])
      toast.show({
        // A pinned summary stays current, so the new version lands under "Earlier versions"
        message: summaries.some((existing) => existing.pinned)
          ? 'New AI summary ready; your pinned summary stays current'
          : 'AI summary ready',
        action: { label: 'Show', onAction: showSummaries },
      })
    } catch (requestError) {
      if (isAiUnavailable(requestError)) {
        setUnavailable(true)
        if (announce) toast.show({ message: SUMMARIES_UNAVAILABLE_MESSAGE })
        return
      }
      const message = problemMessage(requestError, 'Unable to generate the summary.')
      setError(message)
      if (announce) toast.show({ message: `AI summary failed: ${message}` })
    } finally {
      setGenerating(false)
    }
  }

  function setLanguage(tag: string) {
    setLanguageState(tag)
    saveSummaryLanguage(tag)
  }

  return { generating, error, unavailable, language, setLanguage, generate }
}
