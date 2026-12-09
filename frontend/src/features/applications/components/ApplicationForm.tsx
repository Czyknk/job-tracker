import { useId, useState, type FormEvent } from 'react'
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
import { FormError, FormField } from '../../../shared/ui/FormField'
import { refuseBlank } from '../../../shared/ui/refuseBlank'
import { useFieldErrors } from '../../../shared/ui/useFieldErrors'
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
  /** Messages of single fields from the server's validation (field → message), shown at their fields. */
  fieldErrors?: Record<string, string>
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

/**
 * The fields of the form, as the create and update requests name them (the keys of the server's field errors).
 * salary.rangeValid is the backend's min-not-above-max check (@AssertTrue isRangeValid), shown at the maximum.
 */
const FIELDS = [
  'companyId', 'companyName', 'position', 'offerUrl', 'source', 'location', 'workMode', 'employmentType',
  'seniorityLevel', 'dateFound', 'dateApplied', 'deadline', 'salary.min', 'salary.max', 'salary.currency',
  'salary.period', 'salary.basis', 'salary.rangeValid', 'nextStepAt', 'nextStepNote', 'rawDescription', 'notes',
] as const

const NO_FIELD_ERRORS: Record<string, string> = {}

/**
 * A ref for the currency field: the browser refuses what the backend would ([A-Z]{3} after the form uppercases it),
 * with a message saying what is expected; a new callback every render keeps it in step with the value (as refuseBlank).
 */
function checkCurrency(value: string) {
  const code = value.trim()
  const message = code === '' || /^[A-Za-z]{3}$/.test(code) ? '' : 'Enter a 3-letter currency code, e.g. PLN.'
  return (input: HTMLInputElement | null) => {
    input?.setCustomValidity(message)
  }
}

function toAmount(value: string): number | null {
  return value === '' ? null : Number(value)
}

export function ApplicationForm({
  application,
  prefill,
  submitting,
  error,
  fieldErrors = NO_FIELD_ERRORS,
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
  const { errorOf, others, clear, allCleared } = useFieldErrors(fieldErrors, FIELDS)
  // The company has a check of its own before saving; the server's message for it shows in the same place
  const companyMessage = companyError || errorOf('companyId') || errorOf('companyName')
  const companyMessageId = useId()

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
      <FormError message={allCleared ? '' : error} others={others} />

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
                clear('companyId')
                clear('companyName')
              }}
              required
              allowCreate={!application}
              disabled={readOnly}
              aria={companyMessage ? { 'aria-invalid': true, 'aria-describedby': companyMessageId } : undefined}
            />
            {/* An alert only for the form's own check: the server's message comes with the general error's alert */}
            {companyMessage && (
              <p id={companyMessageId} className="field-error" role={companyError ? 'alert' : undefined}>
                {companyMessage}
              </p>
            )}
          </div>

          <FormField label="Position" error={errorOf('position')}>
            {(aria) => (
              <input
                ref={refuseBlank(position)}
                value={position}
                onChange={(event) => {
                  setPosition(event.target.value)
                  clear('position')
                }}
                required
                maxLength={255}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>

          <FormField label="Offer URL" error={errorOf('offerUrl')}>
            {(aria) => (
              <input
                type="url"
                value={offerUrl}
                onChange={(event) => {
                  setOfferUrl(event.target.value)
                  clear('offerUrl')
                }}
                maxLength={1000}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>

          <FormField label="Source" error={errorOf('source')}>
            {(aria) => (
              <select
                value={source}
                onChange={(event) => {
                  setSource(event.target.value as JobSource)
                  clear('source')
                }}
                disabled={readOnly}
                {...aria}
              >
                {jobSources.map((item) => <option key={item} value={item}>{JOB_SOURCE_LABELS[item]}</option>)}
              </select>
            )}
          </FormField>

          <FormField label="Location" error={errorOf('location')}>
            {(aria) => (
              <input
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value)
                  clear('location')
                }}
                maxLength={255}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>

          <FormField label="Work mode" error={errorOf('workMode')}>
            {(aria) => (
              <select
                value={workMode}
                onChange={(event) => {
                  setWorkMode(event.target.value as WorkMode | '')
                  clear('workMode')
                }}
                disabled={readOnly}
                {...aria}
              >
                <option value="">Not set</option>
                {workModes.map((item) => <option key={item} value={item}>{WORK_MODE_LABELS[item]}</option>)}
              </select>
            )}
          </FormField>

          <FormField label="Employment type" error={errorOf('employmentType')}>
            {(aria) => (
              <select
                value={employmentType}
                onChange={(event) => {
                  setEmploymentType(event.target.value as EmploymentType | '')
                  clear('employmentType')
                }}
                disabled={readOnly}
                {...aria}
              >
                <option value="">Not set</option>
                {employmentTypes.map((item) => (
                  <option key={item} value={item}>{EMPLOYMENT_TYPE_LABELS[item]}</option>
                ))}
              </select>
            )}
          </FormField>

          <FormField label="Seniority" error={errorOf('seniorityLevel')}>
            {(aria) => (
              <select
                value={seniorityLevel}
                onChange={(event) => {
                  setSeniorityLevel(event.target.value as SeniorityLevel | '')
                  clear('seniorityLevel')
                }}
                disabled={readOnly}
                {...aria}
              >
                <option value="">Not set</option>
                {seniorityLevels.map((item) => <option key={item} value={item}>{SENIORITY_LABELS[item]}</option>)}
              </select>
            )}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Dates</legend>
        <div className="form-grid">
          <FormField label="Date found" error={errorOf('dateFound')}>
            {(aria) => (
              <input
                type="date"
                value={dateFound}
                onChange={(event) => {
                  setDateFound(event.target.value)
                  clear('dateFound')
                }}
                required
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>

          <FormField label="Date applied" error={errorOf('dateApplied')}>
            {(aria) => (
              <input
                type="date"
                value={dateApplied}
                onChange={(event) => {
                  setDateApplied(event.target.value)
                  clear('dateApplied')
                }}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>

          <FormField label="Deadline" error={errorOf('deadline')}>
            {(aria) => (
              <input
                type="date"
                value={deadline}
                onChange={(event) => {
                  setDeadline(event.target.value)
                  clear('deadline')
                }}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Salary</legend>
        <div className="form-grid">
          <FormField label="Minimum" error={errorOf('salary.min')}>
            {(aria) => (
              <input
                type="number"
                min="0"
                step="0.01"
                value={salaryMin}
                onChange={(event) => {
                  setSalaryMin(event.target.value)
                  clear('salary.min')
                  clear('salary.rangeValid')
                }}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
          <FormField label="Maximum" error={errorOf('salary.max') ?? errorOf('salary.rangeValid')}>
            {(aria) => (
              <input
                type="number"
                min="0"
                step="0.01"
                value={salaryMax}
                onChange={(event) => {
                  setSalaryMax(event.target.value)
                  clear('salary.max')
                  clear('salary.rangeValid')
                }}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
          <FormField label="Currency" error={errorOf('salary.currency')}>
            {(aria) => (
              <input
                ref={checkCurrency(currency)}
                value={currency}
                onChange={(event) => {
                  setCurrency(event.target.value)
                  clear('salary.currency')
                }}
                maxLength={3}
                placeholder="PLN"
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
          <FormField label="Period" error={errorOf('salary.period')}>
            {(aria) => (
              <select
                value={salaryPeriod}
                onChange={(event) => {
                  setSalaryPeriod(event.target.value as SalaryPeriod | '')
                  clear('salary.period')
                }}
                disabled={readOnly}
                {...aria}
              >
                <option value="">Not set</option>
                {salaryPeriods.map((item) => (
                  <option key={item} value={item}>{SALARY_PERIOD_LABELS[item]}</option>
                ))}
              </select>
            )}
          </FormField>
          <FormField label="Basis" error={errorOf('salary.basis')}>
            {(aria) => (
              <select
                value={salaryBasis}
                onChange={(event) => {
                  setSalaryBasis(event.target.value as SalaryBasis | '')
                  clear('salary.basis')
                }}
                disabled={readOnly}
                {...aria}
              >
                <option value="">Not set</option>
                {salaryBases.map((item) => (
                  <option key={item} value={item}>{SALARY_BASIS_LABELS[item]}</option>
                ))}
              </select>
            )}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Next step</legend>
        <div className="form-grid">
          <FormField label="When" error={errorOf('nextStepAt')}>
            {(aria) => (
              <input
                type="datetime-local"
                value={nextStepAt}
                onChange={(event) => {
                  setNextStepAt(event.target.value)
                  clear('nextStepAt')
                }}
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
          <FormField
            label="What"
            error={errorOf('nextStepNote')}
            hint={`${nextStepNote.length}/${NEXT_STEP_NOTE_MAX}`}
          >
            {(aria) => (
              <input
                value={nextStepNote}
                onChange={(event) => {
                  setNextStepNote(event.target.value)
                  clear('nextStepNote')
                }}
                maxLength={NEXT_STEP_NOTE_MAX}
                placeholder="e.g. HR call with Anna"
                disabled={readOnly}
                {...aria}
              />
            )}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Description and notes</legend>
        <FormField label="Job description" error={errorOf('rawDescription')}>
          {(aria) => (
            <textarea
              value={rawDescription}
              onChange={(event) => {
                setRawDescription(event.target.value)
                clear('rawDescription')
              }}
              rows={8}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>

        <FormField label="Notes" error={errorOf('notes')}>
          {(aria) => (
            <textarea
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value)
                clear('notes')
              }}
              rows={5}
              disabled={readOnly}
              {...aria}
            />
          )}
        </FormField>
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
