import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { generateOfferSummary } from '../../documents/summaryApi'
import type { ApplicationDetails } from './useApplicationDetails'

/** The id of the summaries heading, which "Show" in the toast scrolls to. */
export const SUMMARIES_TITLE_ID = 'summaries-title'

export interface SummaryGeneration {
  generating: boolean
  error: string
  /**
   * Generates an AI summary. With announce (after quick add) the progress and the result also come as toasts,
   * because the summaries section is far down the page.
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
  const { application, setSummaries } = details

  async function generate(announce = false) {
    if (!accessToken || !application) return
    setGenerating(true)
    setError('')
    if (announce) toast.show({ message: 'Generating an AI summary of the description...' })

    try {
      const summary = await generateOfferSummary(application.id, accessToken)
      setSummaries((current) => [summary, ...current])
      if (announce) {
        toast.show({
          message: 'AI summary ready',
          action: { label: 'Show', onAction: showSummaries },
        })
      }
    } catch (requestError) {
      const message = problemMessage(requestError, 'Unable to generate the summary.')
      setError(message)
      if (announce) toast.show({ message: `AI summary failed: ${message}` })
    } finally {
      setGenerating(false)
    }
  }

  return { generating, error, generate }
}
