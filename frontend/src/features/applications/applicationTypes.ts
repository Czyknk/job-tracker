import type { Schemas } from '../../shared/api/schemas'

export type ApplicationResponse = Schemas['JobApplicationResponse']
export type ApplicationListItem = Schemas['JobApplicationListItem']
export type StatusHistoryResponse = Schemas['StatusHistoryResponse']
export type ChangeStatusRequest = Schemas['ChangeStatusRequest']
export type NextStepRequest = Schemas['NextStepRequest']
export type DuplicateCandidate = Schemas['DuplicateCandidate']
export type ApplyRequest = Schemas['ApplyRequest']
export type SalaryRangeDto = Schemas['SalaryRangeDto']

/**
 * Body of both create (POST) and update (PUT). The update additionally needs the version that was read,
 * which is why it is optional here.
 */
export type ApplicationRequest = Omit<Schemas['UpdateJobApplicationRequest'], 'version'> & {
  version?: number
}
// A new application; the company is given by companyId or by companyName (created when it does not exist)
export type CreateApplicationRequest = Schemas['CreateJobApplicationRequest']

/**
 * What the full form submits: the update fields, with the company as companyId or (only when adding) as a new
 * companyName.
 */
export type ApplicationFormValues = Omit<ApplicationRequest, 'companyId'> & {
  companyId?: number
  companyName?: string
}

/** What quick add hands over to the full form ("More fields"). */
export interface ApplicationPrefill {
  companyId?: number
  companyName?: string
  position?: string
  offerUrl?: string
  rawDescription?: string
}

export type RecruitmentStatus = ApplicationResponse['currentStatus']
export type JobSource = ApplicationResponse['source']
export type WorkMode = NonNullable<ApplicationResponse['workMode']>
export type EmploymentType = NonNullable<ApplicationResponse['employmentType']>
export type SeniorityLevel = NonNullable<ApplicationResponse['seniorityLevel']>
export type SalaryPeriod = NonNullable<SalaryRangeDto['period']>
export type SalaryBasis = NonNullable<SalaryRangeDto['basis']>
