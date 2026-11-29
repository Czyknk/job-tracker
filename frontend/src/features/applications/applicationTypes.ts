import type { Schemas } from '../../shared/api/schemas'

export type ApplicationResponse = Schemas['JobApplicationResponse']
export type ApplicationListItem = Schemas['JobApplicationListItem']
export type StatusHistoryResponse = Schemas['StatusHistoryResponse']
export type ChangeStatusRequest = Schemas['ChangeStatusRequest']
export type NextStepRequest = Schemas['NextStepRequest']
export type SalaryRangeDto = Schemas['SalaryRangeDto']

/**
 * Body of both create (POST) and update (PUT). The update additionally needs the version that was read,
 * which is why it is optional here.
 */
export type ApplicationRequest = Omit<Schemas['UpdateJobApplicationRequest'], 'version'> & {
  version?: number
}

export type RecruitmentStatus = ApplicationResponse['currentStatus']
export type JobSource = ApplicationResponse['source']
export type WorkMode = NonNullable<ApplicationResponse['workMode']>
export type EmploymentType = NonNullable<ApplicationResponse['employmentType']>
export type SeniorityLevel = NonNullable<ApplicationResponse['seniorityLevel']>
export type SalaryPeriod = NonNullable<SalaryRangeDto['period']>
export type SalaryBasis = NonNullable<SalaryRangeDto['basis']>

// A query parameter of GET /applications, not a schema component, so it is declared here
export type ApplicationArchivedFilter = 'ACTIVE' | 'ARCHIVED' | 'ALL'
