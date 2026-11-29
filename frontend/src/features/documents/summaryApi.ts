import { apiFetch } from '../../shared/api/http'
import type { EditSummaryRequest, GenerateSummaryRequest, OfferSummaryResponse } from './summaryTypes'

export function listOfferSummaries(
  applicationId: number,
  accessToken: string,
): Promise<OfferSummaryResponse[]> {
  return apiFetch<OfferSummaryResponse[]>(
    `/applications/${applicationId}/summaries`,
    {},
    accessToken,
  )
}

/** @param language BCP 47 tag of the summary language; the server default when omitted */
export function generateOfferSummary(
  applicationId: number,
  accessToken: string,
  language?: string,
): Promise<OfferSummaryResponse> {
  const body: GenerateSummaryRequest = { language }
  return apiFetch<OfferSummaryResponse>(
    `/applications/${applicationId}/summaries`,
    { method: 'POST', body: JSON.stringify(body) },
    accessToken,
  )
}

export function editOfferSummary(
  applicationId: number,
  summaryId: number,
  summaryText: string,
  accessToken: string,
): Promise<OfferSummaryResponse> {
  const body: EditSummaryRequest = { summaryText }
  return apiFetch<OfferSummaryResponse>(
    `/applications/${applicationId}/summaries/${summaryId}`,
    { method: 'PUT', body: JSON.stringify(body) },
    accessToken,
  )
}

/** Makes the version the current summary; the server unpins the previously pinned one. */
export function pinOfferSummary(
  applicationId: number,
  summaryId: number,
  accessToken: string,
): Promise<OfferSummaryResponse> {
  return apiFetch<OfferSummaryResponse>(
    `/applications/${applicationId}/summaries/${summaryId}/pin`,
    { method: 'PUT' },
    accessToken,
  )
}

export function unpinOfferSummary(applicationId: number, summaryId: number, accessToken: string): Promise<void> {
  return apiFetch<void>(
    `/applications/${applicationId}/summaries/${summaryId}/pin`,
    { method: 'DELETE' },
    accessToken,
  )
}

export function deleteOfferSummary(applicationId: number, summaryId: number, accessToken: string): Promise<void> {
  return apiFetch<void>(
    `/applications/${applicationId}/summaries/${summaryId}`,
    { method: 'DELETE' },
    accessToken,
  )
}
