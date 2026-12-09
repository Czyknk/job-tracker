import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { statusLabel } from '../../../shared/status/status'
import { FormError } from '../../../shared/ui/FormField'
import { refuseBlank } from '../../../shared/ui/refuseBlank'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { CompanyCombobox, type CompanyChoice } from '../../companies/components/CompanyCombobox'
import { createApplication, findDuplicates } from '../applicationApi'
import type { ApplicationPrefill, DuplicateCandidate } from '../applicationTypes'
import type { DetailsNavigationState } from '../navigationState'
import styles from './QuickAddDialog.module.css'

/** The duplicate check waits for a pause in typing. */
const DUPLICATE_DELAY_MS = 400

/**
 * Adds an application with just company, position and URL (plus an optional pasted description). Rendered only
 * while open. onClose(true) returns focus to the opener; after saving, the page changes, so there is nothing to
 * return to.
 */
export function QuickAddDialog({ onClose }: { onClose: (restoreFocus: boolean) => void }) {
  const { accessToken } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [company, setCompany] = useState<CompanyChoice | null>(null)
  const [position, setPosition] = useState('')
  const [offerUrl, setOfferUrl] = useState('')
  const [description, setDescription] = useState('')
  const [summarize, setSummarize] = useState(true)
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  // A hint only: possible duplicates by URL, or by company and position once the company is a known one
  const companyId = company?.id ?? undefined
  useEffect(() => {
    if (!accessToken) return
    const url = offerUrl.trim()
    const title = position.trim()
    if (!url && !(companyId && title)) return
    let active = true
    const timer = window.setTimeout(() => {
      findDuplicates({ offerUrl: url, companyId, position: companyId ? title : undefined }, accessToken)
        .then((result) => {
          if (active) setDuplicates(result)
        })
        .catch(() => undefined)
    }, DUPLICATE_DELAY_MS)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [accessToken, companyId, offerUrl, position])

  // Hide hints that no longer apply as soon as the inputs are cleared (without waiting for the next check)
  const visibleDuplicates = offerUrl.trim() || (companyId && position.trim()) ? duplicates : []

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accessToken) return
    if (!company) {
      setError('Pick a company or type a new name.')
      return
    }

    setSubmitting(true)
    setError('')
    const rawDescription = description.trim()
    try {
      const created = await createApplication({
        ...(company.id !== null ? { companyId: company.id } : { companyName: company.name }),
        position: position.trim(),
        offerUrl: offerUrl.trim() || null,
        rawDescription: rawDescription || null,
      }, accessToken)
      onClose(false)
      const state: DetailsNavigationState = { generateSummary: Boolean(rawDescription) && summarize }
      navigate(`/applications/${created.id}`, { state })
      toast.show({ message: `Added ${created.position} at ${created.companyName}` })
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to add the application.'))
      setSubmitting(false)
    }
  }

  function openFullForm() {
    const prefill: ApplicationPrefill = {
      companyId: company?.id ?? undefined,
      // A new company (no id yet) travels by name; the full form creates it on save
      companyName: company?.name,
      position: position.trim() || undefined,
      offerUrl: offerUrl.trim() || undefined,
      rawDescription: description.trim() || undefined,
    }
    onClose(false)
    navigate('/applications/new', { state: { prefill } })
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      onClose={() => onClose(true)}
      onCancel={(event) => {
        if (submitting) event.preventDefault()
      }}
    >
      <form className="modal-body" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 id={titleId}>New application</h2>
          <p className="section-hint">The essentials now; everything else can wait.</p>
        </div>

        <FormError message={error} />

        <CompanyCombobox label="Company" value={company} onChange={setCompany} required autoFocus />

        <label>
          Position
          <input
            ref={refuseBlank(position)}
            value={position}
            onChange={(event) => setPosition(event.target.value)}
            required
            maxLength={255}
            placeholder="e.g. Junior Java Developer"
          />
        </label>

        <label>
          Offer URL
          <input
            type="text"
            inputMode="url"
            value={offerUrl}
            onChange={(event) => setOfferUrl(event.target.value)}
            maxLength={1000}
            placeholder="Paste the link to the offer"
          />
        </label>

        {visibleDuplicates.length > 0 && (
          <div className={styles.duplicates} role="status">
            <p className={styles.duplicatesTitle}>Possibly added already</p>
            <ul>
              {visibleDuplicates.map((candidate) => (
                <li key={candidate.id}>
                  {/* A new tab keeps this dialog and what is typed in it */}
                  <a href={`${import.meta.env.BASE_URL}applications/${candidate.id}`} target="_blank" rel="noreferrer">
                    {candidate.position} · {candidate.companyName}
                  </a>{' '}
                  <span className={styles.muted}>
                    {statusLabel(candidate.currentStatus)}
                    {candidate.archived ? ', archived' : ''}
                    {candidate.reason === 'SAME_URL' ? ' · same link' : ' · same position'}
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.muted}>You can still add it.</p>
          </div>
        )}

        <details className={styles.more}>
          <summary>Job description</summary>
          <label>
            Paste the offer text
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={6}
            />
          </label>
          {description.trim() && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={summarize}
                onChange={(event) => setSummarize(event.target.checked)}
              />
              Summarize with AI after saving
            </label>
          )}
        </details>

        <div className={`form-actions ${styles.actions}`}>
          <button type="button" className="button-link" onClick={openFullForm} disabled={submitting}>
            More fields
          </button>
          <button
            type="button"
            className="button-secondary"
            onClick={() => dialogRef.current?.close()}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={submitting}>
            {submitting ? 'Adding...' : 'Add application'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
