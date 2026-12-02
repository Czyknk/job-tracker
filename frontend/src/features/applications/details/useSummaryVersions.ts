import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { formatDateTime } from '../../../shared/dates'
import { useToast } from '../../../shared/ui/useToast'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import {
  deleteOfferSummary,
  editOfferSummary,
  pinOfferSummary,
  unpinOfferSummary,
} from '../../documents/summaryApi'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import type { ApplicationDetails } from './useApplicationDetails'

export interface SummaryVersions {
  /** The summary shown first: the pinned version, otherwise the newest. */
  current: OfferSummaryResponse | null
  /** All other versions, newest first. */
  earlier: OfferSummaryResponse[]
  /** The version a pin, unpin or delete is running for; its menu is disabled meanwhile. */
  busyId: number | null
  /** Saves an edited text; rejects with the API error, which the editor shows. */
  save: (summary: OfferSummaryResponse, summaryText: string) => Promise<void>
  pin: (summary: OfferSummaryResponse) => void
  unpin: (summary: OfferSummaryResponse) => void
  remove: (summary: OfferSummaryResponse) => void
}

/** The summary versions of an application and what the user can do with them. */
export function useSummaryVersions(details: ApplicationDetails): SummaryVersions {
  const { accessToken } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [busyId, setBusyId] = useState<number | null>(null)
  const { application, summaries, setSummaries } = details
  const current = summaries.find((summary) => summary.pinned) ?? summaries[0] ?? null
  const earlier = summaries.filter((summary) => summary !== current)

  function replace(updated: OfferSummaryResponse) {
    setSummaries((list) => list.map((summary) => (summary.id === updated.id ? updated : summary)))
  }

  async function run(summary: OfferSummaryResponse, action: () => Promise<void>, failure: string) {
    setBusyId(summary.id)
    try {
      await action()
    } catch (requestError) {
      toast.show({ message: problemMessage(requestError, failure) })
    } finally {
      setBusyId(null)
    }
  }

  async function save(summary: OfferSummaryResponse, summaryText: string) {
    if (!accessToken || !application) return
    replace(await editOfferSummary(application.id, summary.id, summaryText, accessToken))
    toast.show({ message: 'Summary saved' })
  }

  function pin(summary: OfferSummaryResponse) {
    if (!accessToken || !application) return
    void run(summary, async () => {
      const pinned = await pinOfferSummary(application.id, summary.id, accessToken)
      // The server unpinned the previous one in the same step
      setSummaries((list) => list.map((item) => (item.id === pinned.id ? pinned : { ...item, pinned: false })))
      toast.show({ message: 'Pinned as the current summary' })
    }, 'Unable to pin the summary.')
  }

  function unpin(summary: OfferSummaryResponse) {
    if (!accessToken || !application) return
    void run(summary, async () => {
      await unpinOfferSummary(application.id, summary.id, accessToken)
      replace({ ...summary, pinned: false })
      toast.show({ message: 'Unpinned; the newest version is current again' })
    }, 'Unable to unpin the summary.')
  }

  async function remove(summary: OfferSummaryResponse) {
    if (!accessToken || !application) return
    const confirmed = await confirm({
      title: `Delete the summary from ${formatDateTime(summary.generatedAt)}?`,
      message: 'This version is deleted; the other versions stay. This cannot be undone.',
      confirmLabel: 'Delete version',
      danger: true,
    })
    if (!confirmed) return
    void run(summary, async () => {
      await deleteOfferSummary(application.id, summary.id, accessToken)
      setSummaries((list) => list.filter((item) => item.id !== summary.id))
      toast.show({ message: 'Summary version deleted' })
    }, 'Unable to delete the summary.')
  }

  return { current, earlier, busyId, save, pin, unpin, remove }
}
