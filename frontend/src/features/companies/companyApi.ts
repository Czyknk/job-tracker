import { apiFetch } from '../../shared/api/http'
import type { CompanyOption, CompanyRequest, CompanyResponse } from './companyTypes'

export function listCompanies(accessToken: string): Promise<CompanyResponse[]> {
  return apiFetch<CompanyResponse[]>('/companies', {}, accessToken)
}

/** Autocomplete: companies whose name contains q (prefix matches first); a blank q gives the first ones. */
export function lookupCompanies(q: string, accessToken: string, limit = 8): Promise<CompanyOption[]> {
  const params = new URLSearchParams({ limit: String(limit) })
  if (q.trim()) params.set('q', q.trim())
  return apiFetch<CompanyOption[]>(`/companies/lookup?${params.toString()}`, {}, accessToken)
}

export function getCompany(
  companyId: number,
  accessToken: string,
): Promise<CompanyResponse> {
  return apiFetch<CompanyResponse>(`/companies/${companyId}`, {}, accessToken)
}

export function createCompany(
  request: CompanyRequest,
  accessToken: string,
): Promise<CompanyResponse> {
  return apiFetch<CompanyResponse>('/companies', {
    method: 'POST',
    body: JSON.stringify(request),
  }, accessToken)
}

export function updateCompany(
  companyId: number,
  request: CompanyRequest,
  accessToken: string,
): Promise<CompanyResponse> {
  return apiFetch<CompanyResponse>(`/companies/${companyId}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  }, accessToken)
}

export function deleteCompany(
  companyId: number,
  accessToken: string,
): Promise<void> {
  return apiFetch<void>(`/companies/${companyId}`, {
    method: 'DELETE',
  }, accessToken)
}
