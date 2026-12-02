import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSettings } from '../../../shared/api/useSettings'
import { daysAgo, formatDate } from '../../../shared/dates'
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_SOURCE_LABELS,
  SENIORITY_LABELS,
  WORK_MODE_LABELS,
} from '../../../shared/labels'
import { STATUS_META } from '../../../shared/status/status'
import type { ApplicationResponse } from '../applicationTypes'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import { formatSalary } from '../salary'
import styles from './OverviewSection.module.css'
import { languageName } from './summaryLanguages'

/** Longer descriptions start collapsed. */
const LONG_DESCRIPTION = 600

interface Fact {
  label: string
  value: ReactNode
  /** Two columns wide: a value that would otherwise wrap over three lines (the salary with its period and type) */
  wide?: boolean
}

/** "pracuj.pl" from a full offer URL; the whole URL if it cannot be read. */
function hostOf(url: string): string {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

interface OverviewSectionProps {
  application: ApplicationResponse
  /** The current AI summary (pinned, otherwise newest); its first lines are shown as a teaser. */
  summary: OfferSummaryResponse | null
  /** Label of the link to all summary versions, e.g. "Open in Prepare" when Prepare is a tab. */
  openSummaryLabel: string
  onOpenSummary: () => void
  canWrite: boolean
}

/** The offer at a glance: the known facts, the link, the description, and which fields are still empty. */
export function OverviewSection({
  application,
  summary,
  openSummaryLabel,
  onOpenSummary,
  canWrite,
}: OverviewSectionProps) {
  const settings = useSettings()
  const [descriptionOpen, setDescriptionOpen] = useState(false)
  const salary = formatSalary(application.salary)
  const description = application.rawDescription?.trim() ?? ''
  const longDescription = description.length > LONG_DESCRIPTION

  const facts: Fact[] = []
  const missing: string[] = []
  function add(label: string, value: ReactNode | null | undefined, wide = false) {
    if (value === null || value === undefined || value === '') missing.push(label.toLowerCase())
    else facts.push({ label, value, wide })
  }

  add('Salary', salary, true)
  add('Location', application.location)
  add('Work mode', application.workMode && WORK_MODE_LABELS[application.workMode])
  add('Employment', application.employmentType && EMPLOYMENT_TYPE_LABELS[application.employmentType])
  add('Seniority', application.seniorityLevel && SENIORITY_LABELS[application.seniorityLevel])
  add('Deadline', application.deadline && <Deadline application={application} deadlineDays={settings?.deadlineDays} />)
  facts.push({ label: 'Found', value: formatDate(application.dateFound) })
  if (application.dateApplied) facts.push({ label: 'Applied', value: formatDate(application.dateApplied) })
  facts.push({ label: 'Source', value: JOB_SOURCE_LABELS[application.source] })

  return (
    <section className={styles.overview} aria-label="Overview">
      {application.offerUrl && (
        <p className={styles.offer}>
          <span className={styles.offerLabel}>Offer</span>
          <a href={application.offerUrl} target="_blank" rel="noreferrer" title={application.offerUrl}>
            {hostOf(application.offerUrl)} <span aria-hidden="true">↗</span>
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </p>
      )}

      <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.label} className={fact.wide ? `${styles.fact} ${styles.wide}` : styles.fact}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {missing.length > 0 && (
        <p className={styles.missing}>
          Not set: {missing.join(', ')}.{' '}
          {canWrite && <Link to={`/applications/${application.id}/edit`}>Fill in</Link>}
        </p>
      )}

      {summary && (
        <div className={styles.summary}>
          <h2 className={styles.descriptionTitle}>AI summary</h2>
          <p className={styles.summaryMeta}>
            {summary.pinned && 'Pinned · '}
            {languageName(summary.language)} · <time dateTime={summary.generatedAt}>{formatDate(summary.generatedAt)}</time>
          </p>
          <p className={`${styles.text} ${styles.teaser}`}>{summary.summaryText}</p>
          <button type="button" className={`button-link ${styles.toggle}`} onClick={onOpenSummary}>
            {openSummaryLabel}
          </button>
        </div>
      )}

      <div className={styles.description}>
        <h2 className={styles.descriptionTitle}>Job description</h2>
        {description ? (
          <>
            <p
              id="job-description"
              className={longDescription && !descriptionOpen ? `${styles.text} ${styles.clamped}` : styles.text}
            >
              {description}
            </p>
            {longDescription && (
              <button
                type="button"
                className={`button-link ${styles.toggle}`}
                aria-expanded={descriptionOpen}
                aria-controls="job-description"
                onClick={() => setDescriptionOpen((open) => !open)}
              >
                {descriptionOpen ? 'Show less' : 'Show full description'}
              </button>
            )}
          </>
        ) : (
          <p className={styles.empty}>
            No description yet. Paste the offer text to keep it after the posting disappears
            {canWrite ? ' (Edit → Job description).' : '.'}
          </p>
        )}
      </div>
    </section>
  )
}

/** The deadline with how far it is; a warning colour when it is close or passed and the process is still open. */
function Deadline({ application, deadlineDays }: { application: ApplicationResponse, deadlineDays?: number }) {
  if (!application.deadline) return null
  const daysLeft = -daysAgo(application.deadline)
  const open = !STATUS_META[application.currentStatus].closed && !application.archived
  const urgent = open && (daysLeft < 0 || (deadlineDays !== undefined && daysLeft <= deadlineDays))
  const relative = daysLeft < 0 ? 'passed' : daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`
  return (
    <span className={urgent ? styles.urgent : undefined}>
      {formatDate(application.deadline)} <span className={styles.relative}>({relative})</span>
    </span>
  )
}
