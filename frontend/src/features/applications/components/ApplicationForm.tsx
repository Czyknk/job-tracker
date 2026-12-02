import { useState, type FormEvent } from 'react'
import { fromDateTimeLocal, toDateTimeLocal, todayIso } from '../../../shared/dates'
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_SOURCE_LABELS,
  optionsOf,
  SALARY_BASIS_LABELS,
  SALARY_PERIOD_LABELS,
  SENIORITY_LABELS,
  WORK_MODE_LABELS,
} from '../../../shared/labels'
import { CompanyCombobox, type CompanyChoice } from '../../companies/components/CompanyCombobox'
import type {
  ApplicationFormValues,
  ApplicationPrefill,
  ApplicationResponse,
  EmploymentType,
  JobSource,
  SalaryBasis,
  SalaryPeriod,
  SeniorityLevel,
  WorkMode,
} from '../applicationTypes'

interface ApplicationFormProps {
  application?: ApplicationResponse
  /** Starting values for a new application, e.g. from quick add's "More fields". */
  prefill?: ApplicationPrefill
  submitting: boolean
  error: string
  onSubmit: (values: ApplicationFormValues) => Promise<void>
  onCancel: () => void
  readOnly: boolean
}

const jobSources = optionsOf(JOB_SOURCE_LABELS)
const workModes = optionsOf(WORK_MODE_LABELS)
const employmentTypes = optionsOf(EMPLOYMENT_TYPE_LABELS)
const seniorityLevels = optionsOf(SENIORITY_LABELS)
const salaryPeriods = optionsOf(SALARY_PERIOD_LABELS)
const salaryBases = optionsOf(SALARY_BASIS_LABELS)

// Matches @Size(max = 200) on nextStepNote in the backend
const NEXT_STEP_NOTE_MAX = 200

function toAmount(value: string): number | null {
  return value === '' ? null : Number(value)
}

export function ApplicationForm({
  application,
  prefill,
  submitting,
  error,
  onSubmit,
  onCancel,
  readOnly,
}: ApplicationFormProps) {
  const [company, setCompany] = useState<CompanyChoice | null>(() => {
    if (application) return { id: application.companyId, name: application.companyName }
    if (prefill?.companyName) return { id: prefill.companyId ?? null, name: prefill.companyName }
    return null
  })
  const [companyError, setCompanyError] = useState('')
  const [position, setPosition] = useState(application?.position ?? prefill?.position ?? '')
  const [offerUrl, setOfferUrl] = useState(application?.offerUrl ?? prefill?.offerUrl ?? '')
  const [source, setSource] = useState<JobSource>(application?.source ?? 'OTHER')
  const [location, setLocation] = useState(application?.location ?? '')
  const [workMode, setWorkMode] = useState<WorkMode | ''>(application?.workMode ?? '')
  const [employmentType, setEmploymentType] = useState<EmploymentType | ''>(
    application?.employmentType ?? '',
  )
  const [seniorityLevel, setSeniorityLevel] = useState<SeniorityLevel | ''>(
    application?.seniorityLevel ?? '',
  )
  // Number inputs work with strings; the API expects numbers (converted on submit)
  const [salaryMin, setSalaryMin] = useState(application?.salary?.min?.toString() ?? '')
  const [salaryMax, setSalaryMax] = useState(application?.salary?.max?.toString() ?? '')
  const [currency, setCurrency] = useState(application?.salary?.currency ?? '')
  const [salaryPeriod, setSalaryPeriod] = useState<SalaryPeriod | ''>(
    application?.salary?.period ?? '',
  )
  const [salaryBasis, setSalaryBasis] = useState<SalaryBasis | ''>(
    application?.salary?.basis ?? '',
  )
  const [rawDescription, setRawDescription] = useState(
    application?.rawDescription ?? prefill?.rawDescription ?? '',
  )
  const [deadline, setDeadline] = useState(application?.deadline ?? '')
  const [dateFound, setDateFound] = useState(() => application?.dateFound ?? todayIso())
  const [dateApplied, setDateApplied] = useState(application?.dateApplied ?? '')
  const [notes, setNotes] = useState(application?.notes ?? '')
  const [nextStepAt, setNextStepAt] = useState(
    () => application?.nextStepAt ? toDateTimeLocal(application.nextStepAt) : '',
  )
  const [nextStepNote, setNextStepNote] = useState(application?.nextStepNote ?? '')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // Editing keeps to existing companies (the update takes an id); a new one is only possible when adding
    if (!company || (application && company.id === null)) {
      setCompanyError(application ? 'Pick an existing company from the list.' : 'Pick a company or type a new name.')
      return
    }
    setCompanyError('')

    const hasSalary = Boolean(
      salaryMin || salaryMax || currency || salaryPeriod || salaryBasis,
    )

    await onSubmit({
      ...(company.id !== null ? { companyId: company.id } : { companyName: company.name }),
      position: position.trim(),
      offerUrl: offerUrl.trim() || null,
      source,
      location: location.trim() || null,
      workMode: workMode || null,
      employmentType: employmentType || null,
      seniorityLevel: seniorityLevel || null,
      salary: hasSalary
        ? {
            min: toAmount(salaryMin),
            max: toAmount(salaryMax),
            currency: currency.trim().toUpperCase() || null,
            period: salaryPeriod || null,
            basis: salaryBasis || null,
          }
        : null,
      rawDescription: rawDescription.trim() || null,
      deadline: deadline || null,
      dateFound,
      dateApplied: dateApplied || null,
      notes: notes.trim() || null,
      nextStepAt: nextStepAt ? fromDateTimeLocal(nextStepAt) : null,
      nextStepNote: nextStepNote.trim() || null,
      version: application?.version,
    })
  }

  return (
    <form className="application-form" onSubmit={handleSubmit}>
      {error && <p className="form-error" role="alert">{error}</p>}

      {/* Sections in the order the information usually arrives: the offer, its dates, pay, what is next, the text */}
      <fieldset className="form-section">
        <legend>Offer</legend>
        <div className="form-grid">
          <div>
            <CompanyCombobox
              label="Company"
              value={company}
              onChange={(value) => {
                setCompany(value)
                setCompanyError('')
              }}
              required
              allowCreate={!application}
              disabled={readOnly}
            />
            {companyError && <p className="field-error" role="alert">{companyError}</p>}
          </div>

          <label>
            Position
            <input
              value={position}
              onChange={(event) => setPosition(event.target.value)}
              required
              maxLength={255}
              disabled={readOnly}
            />
          </label>

          <label>
            Offer URL
            <input
              type="url"
              value={offerUrl}
              onChange={(event) => setOfferUrl(event.target.value)}
              maxLength={1000}
              disabled={readOnly}
            />
          </label>

          <label>
            Source
            <select
              value={source}
              onChange={(event) => setSource(event.target.value as JobSource)}
              disabled={readOnly}
            >
              {jobSources.map((item) => <option key={item} value={item}>{JOB_SOURCE_LABELS[item]}</option>)}
            </select>
          </label>

          <label>
            Location
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              maxLength={255}
              disabled={readOnly}
            />
          </label>

          <label>
            Work mode
            <select
              value={workMode}
              onChange={(event) => setWorkMode(event.target.value as WorkMode | '')}
              disabled={readOnly}
            >
              <option value="">Not set</option>
              {workModes.map((item) => <option key={item} value={item}>{WORK_MODE_LABELS[item]}</option>)}
            </select>
          </label>

          <label>
            Employment type
            <select
              value={employmentType}
              onChange={(event) => setEmploymentType(event.target.value as EmploymentType | '')}
              disabled={readOnly}
            >
              <option value="">Not set</option>
              {employmentTypes.map((item) => (
                <option key={item} value={item}>{EMPLOYMENT_TYPE_LABELS[item]}</option>
              ))}
            </select>
          </label>

          <label>
            Seniority
            <select
              value={seniorityLevel}
              onChange={(event) => setSeniorityLevel(event.target.value as SeniorityLevel | '')}
              disabled={readOnly}
            >
              <option value="">Not set</option>
              {seniorityLevels.map((item) => <option key={item} value={item}>{SENIORITY_LABELS[item]}</option>)}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Dates</legend>
        <div className="form-grid">
          <label>
            Date found
            <input
              type="date"
              value={dateFound}
              onChange={(event) => setDateFound(event.target.value)}
              required
              disabled={readOnly}
            />
          </label>

          <label>
            Date applied
            <input
              type="date"
              value={dateApplied}
              onChange={(event) => setDateApplied(event.target.value)}
              disabled={readOnly}
            />
          </label>

          <label>
            Deadline
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              disabled={readOnly}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Salary</legend>
        <div className="form-grid">
          <label>
            Minimum
            <input
              type="number"
              min="0"
              step="0.01"
              value={salaryMin}
              onChange={(event) => setSalaryMin(event.target.value)}
              disabled={readOnly}
            />
          </label>
          <label>
            Maximum
            <input
              type="number"
              min="0"
              step="0.01"
              value={salaryMax}
              onChange={(event) => setSalaryMax(event.target.value)}
              disabled={readOnly}
            />
          </label>
          <label>
            Currency
            <input
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              maxLength={3}
              placeholder="PLN"
              disabled={readOnly}
            />
          </label>
          <label>
            Period
            <select
              value={salaryPeriod}
              onChange={(event) => setSalaryPeriod(event.target.value as SalaryPeriod | '')}
              disabled={readOnly}
            >
              <option value="">Not set</option>
              {salaryPeriods.map((item) => (
                <option key={item} value={item}>{SALARY_PERIOD_LABELS[item]}</option>
              ))}
            </select>
          </label>
          <label>
            Basis
            <select
              value={salaryBasis}
              onChange={(event) => setSalaryBasis(event.target.value as SalaryBasis | '')}
              disabled={readOnly}
            >
              <option value="">Not set</option>
              {salaryBases.map((item) => (
                <option key={item} value={item}>{SALARY_BASIS_LABELS[item]}</option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Next step</legend>
        <div className="form-grid">
          <label>
            When
            <input
              type="datetime-local"
              value={nextStepAt}
              onChange={(event) => setNextStepAt(event.target.value)}
              disabled={readOnly}
            />
          </label>
          <label>
            What
            <input
              value={nextStepNote}
              onChange={(event) => setNextStepNote(event.target.value)}
              maxLength={NEXT_STEP_NOTE_MAX}
              placeholder="e.g. HR call with Anna"
              aria-describedby="next-step-note-count"
              disabled={readOnly}
            />
            <span id="next-step-note-count" className="field-hint">
              {nextStepNote.length}/{NEXT_STEP_NOTE_MAX}
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Description and notes</legend>
        <label>
          Job description
          <textarea
            value={rawDescription}
            onChange={(event) => setRawDescription(event.target.value)}
            rows={8}
            disabled={readOnly}
          />
        </label>

        <label>
          Notes
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={5}
            disabled={readOnly}
          />
        </label>
      </fieldset>

      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel}>
          Back
        </button>
        {!readOnly && (
          <button type="submit" className="button-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save application'}
          </button>
        )}
      </div>
    </form>
  )
}
