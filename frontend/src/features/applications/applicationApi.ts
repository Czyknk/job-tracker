import { apiFetch } from '../../shared/api/http'
import type { paths } from '../../shared/api/schema'
import type { PageResponse } from '../../shared/api/types'
import type {
  ApplicationRequest,
  ApplicationResponse,
  ApplicationListItem,
  ApplyRequest,
  ChangeStatusRequest,
  CreateApplicationRequest,
  DuplicateCandidate,
  NextStepRequest,
  RecruitmentStatus,
  StatusHistoryResponse,
} from './applicationTypes'

/** Query parameters of GET /api/applications, taken from the generated schema. */
export type ApplicationListParams = NonNullable<paths['/api/applications']['get']['parameters']['query']>

export function listApplications(
  accessToken: string,
  filters: ApplicationListParams,
): Promise<PageResponse<ApplicationListItem>> {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue
    // Arrays (status, sort) are sent as repeated parameters: status=APPLIED&status=HR_SCREEN
    for (const item of Array.isArray(value) ? value : [value]) params.append(name, String(item))
  }

  return apiFetch<PageResponse<ApplicationListItem>>(
    `/applications?${params.toString()}`,
    {},
    accessToken,
  )
}

/** Query parameters of GET /api/applications/duplicates. */
export type DuplicateParams = NonNullable<paths['/api/applications/duplicates']['get']['parameters']['query']>

/** Existing applications that may be the offer being added; a hint only. */
export function findDuplicates(params: DuplicateParams, accessToken: string): Promise<DuplicateCandidate[]> {
  const query = new URLSearchParams()
  if (params.offerUrl?.trim()) query.set('offerUrl', params.offerUrl.trim())
  if (params.companyId) query.set('companyId', String(params.companyId))
  if (params.position?.trim()) query.set('position', params.position.trim())
  return apiFetch<DuplicateCandidate[]>(`/applications/duplicates?${query.toString()}`, {}, accessToken)
}

export function getApplication(
  applicationId: number,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(`/applications/${applicationId}`, {}, accessToken)
}

export function createApplication(
  request: CreateApplicationRequest,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>('/applications', {
    method: 'POST',
    body: JSON.stringify(request),
  }, accessToken)
}

export function updateApplication(
  applicationId: number,
  request: ApplicationRequest,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(`/applications/${applicationId}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  }, accessToken)
}

export function deleteApplication(
  applicationId: number,
  accessToken: string,
): Promise<void> {
  return apiFetch<void>(`/applications/${applicationId}`, {
    method: 'DELETE',
  }, accessToken)
}

export function updateApplicationNotes(
  applicationId: number,
  notes: string,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(`/applications/${applicationId}/notes`, {
    method: 'PUT',
    body: JSON.stringify({ notes }),
  }, accessToken)
}

/** Sets or clears only the planned next step; needs no version. */
export function updateApplicationNextStep(
  applicationId: number,
  request: NextStepRequest,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(`/applications/${applicationId}/next-step`, {
    method: 'PUT',
    body: JSON.stringify(request),
  }, accessToken)
}

export function archiveApplication(
  applicationId: number,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(
    `/applications/${applicationId}/archive`,
    { method: 'POST' },
    accessToken,
  )
}

export function unarchiveApplication(
  applicationId: number,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(
    `/applications/${applicationId}/unarchive`,
    { method: 'POST' },
    accessToken,
  )
}

/**
 * Marks a FOUND application as applied in one transaction: the APPLIED entry (which sets dateApplied) and the
 * documents that were sent (attached idempotently). Returns the updated application.
 */
export function applyApplication(
  applicationId: number,
  request: ApplyRequest,
  accessToken: string,
): Promise<ApplicationResponse> {
  return apiFetch<ApplicationResponse>(`/applications/${applicationId}/apply`, {
    method: 'POST',
    body: JSON.stringify(request),
  }, accessToken)
}

export function getApplicationHistory(
  applicationId: number,
  accessToken: string,
): Promise<StatusHistoryResponse[]> {
  return apiFetch<StatusHistoryResponse[]>(
    `/applications/${applicationId}/history`,
    {},
    accessToken,
  )
}

export function changeApplicationStatus(
  applicationId: number,
  request: ChangeStatusRequest,
  accessToken: string,
): Promise<StatusHistoryResponse> {
  return apiFetch<StatusHistoryResponse>(
    `/applications/${applicationId}/status`,
    {
      method: 'POST',
      body: JSON.stringify(request),
    },
    accessToken,
  )
}

export function updateHistoryEntry(
  applicationId: number,
  entryId: number,
  request: {
    status: RecruitmentStatus
    changedAt: string
    note: string | null
  },
  accessToken: string,
): Promise<StatusHistoryResponse> {
  return apiFetch<StatusHistoryResponse>(
    `/applications/${applicationId}/history/${entryId}`,
    {
      method: 'PUT',
      body: JSON.stringify(request),
    },
    accessToken,
  )
}

export function deleteHistoryEntry(
  applicationId: number,
  entryId: number,
  accessToken: string,
): Promise<void> {
  return apiFetch<void>(
    `/applications/${applicationId}/history/${entryId}`,
    { method: 'DELETE' },
    accessToken,
  )
}

export function attachContactToHistory(
  applicationId: number,
  entryId: number,
  contactId: number,
  accessToken: string,
): Promise<void> {
  return apiFetch<void>(
    `/applications/${applicationId}/history/${entryId}/contacts/${contactId}`,
    { method: 'PUT' },
    accessToken,
  )
}

export function detachContactFromHistory(
  applicationId: number,
  entryId: number,
  contactId: number,
  accessToken: string,
): Promise<void> {
  return apiFetch<void>(
    `/applications/${applicationId}/history/${entryId}/contacts/${contactId}`,
    { method: 'DELETE' },
    accessToken,
  )
}
