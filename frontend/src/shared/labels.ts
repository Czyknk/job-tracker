import type { Schemas } from './api/schemas'

type Application = Schemas['JobApplicationResponse']
type Salary = Schemas['SalaryRangeDto']

/**
 * Display labels for the API's enum values. Each map is a Record over the generated type, so a value added in
 * the backend breaks the build until it gets a label. Key order is the order of select options.
 */
export const JOB_SOURCE_LABELS: Record<Application['source'], string> = {
  PRACUJ_PL: 'Pracuj.pl',
  LINKEDIN: 'LinkedIn',
  THE_PROTOCOL: 'theprotocol.it',
  JUST_JOIN_IT: 'Just Join IT',
  OTHER: 'Other',
}

export const WORK_MODE_LABELS: Record<NonNullable<Application['workMode']>, string> = {
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ONSITE: 'On-site',
}

export const EMPLOYMENT_TYPE_LABELS: Record<NonNullable<Application['employmentType']>, string> = {
  UOP: 'Employment contract (UoP)',
  B2B: 'B2B',
  ZLECENIE: 'Mandate contract',
  OTHER: 'Other',
}

export const SENIORITY_LABELS: Record<NonNullable<Application['seniorityLevel']>, string> = {
  INTERN: 'Intern',
  JUNIOR: 'Junior',
  MID: 'Mid',
  SENIOR: 'Senior',
}

export const SALARY_PERIOD_LABELS: Record<NonNullable<Salary['period']>, string> = {
  MONTH: 'per month',
  HOUR: 'per hour',
}

export const SALARY_BASIS_LABELS: Record<NonNullable<Salary['basis']>, string> = {
  GROSS: 'gross',
  NET: 'net',
}

export const DOCUMENT_TYPE_LABELS: Record<Schemas['DocumentResponse']['type'], string> = {
  CV: 'CV',
  COVER_LETTER: 'Cover letter',
  OTHER: 'Other',
}

/** The keys of a label map, typed, in their declared order (for select options). */
export function optionsOf<K extends string>(labels: Record<K, string>): K[] {
  return Object.keys(labels) as K[]
}

/** Label for an optional value; a dash when it is not set. */
export function labelOrDash<K extends string>(labels: Record<K, string>, value: K | null | undefined): string {
  return value ? labels[value] : '-'
}

/** Texts of the app shell: navigation, the demo banner and shared actions. */
export const SHELL_LABELS = {
  appName: 'Job Tracker',
  mainNavigation: 'Main navigation',
  skipToContent: 'Skip to content',
  today: 'Today',
  applications: 'Applications',
  documents: 'Documents',
  companies: 'Companies',
  contacts: 'Contacts',
  settings: 'Settings',
  signOut: 'Sign out',
  more: 'More',
  newApplication: 'New application',
  demoBanner: 'Demo mode, read-only. You can look around, but changes are disabled.',
  staticDemoBanner: 'Demo with sample data: your changes are saved only in this browser.',
  resetDemo: 'Reset demo data',
} as const
