import { useState } from 'react'
import type { ApplicationResponse } from '../applicationTypes'
import styles from './SummariesSection.module.css'
import { SummaryCard } from './SummaryCard'
import { SummaryLanguagePicker } from './SummaryLanguagePicker'
import { SUMMARIES_TITLE_ID, SUMMARIES_UNAVAILABLE_MESSAGE, type SummaryGeneration } from './useSummaryGeneration'
import type { SummaryVersions } from './useSummaryVersions'

interface SummariesSectionProps {
  application: ApplicationResponse
  versions: SummaryVersions
  generation: SummaryGeneration
  canWrite: boolean
}

/** The current AI summary of the offer, with the earlier versions folded away, and "Generate summary". */
export function SummariesSection({ application, versions, generation, canWrite }: SummariesSectionProps) {
  const { current, earlier } = versions
  const hasDescription = Boolean(application.rawDescription?.trim())
  // False while "Other" holds a code that is not a language
  const [languageValid, setLanguageValid] = useState(true)
  const off = generation.generating || generation.unavailable || !hasDescription

  return (
    <section className="pipeline-section" aria-labelledby={SUMMARIES_TITLE_ID}>
      <div className="page-header">
        <div>
          <p className="eyebrow">AI</p>
          <h2 id={SUMMARIES_TITLE_ID}>Offer summary</h2>
        </div>
      </div>

      {canWrite && (
        <div className={styles.generate}>
          <SummaryLanguagePicker
            value={generation.language}
            onChange={(tag) => {
              setLanguageValid(tag !== null)
              if (tag) generation.setLanguage(tag)
            }}
            disabled={off}
          />
          <button
            type="button"
            className="button-primary"
            onClick={() => void generation.generate()}
            disabled={off || !languageValid}
          >
            {generation.generating ? 'Generating...' : current ? 'Generate again' : 'Generate summary'}
          </button>
        </div>
      )}

      {generation.unavailable && <p className={styles.note}>{SUMMARIES_UNAVAILABLE_MESSAGE}</p>}
      {generation.error && <p className="form-error" role="alert">{generation.error}</p>}
      {canWrite && !hasDescription && !current && (
        <p className={styles.note}>Add the job description (Edit) to summarize the offer with AI.</p>
      )}

      {current ? (
        <SummaryCard summary={current} versions={versions} canWrite={canWrite} />
      ) : (
        <p className={styles.empty}>No AI summary yet.</p>
      )}

      {earlier.length > 0 && (
        <details className={styles.earlier}>
          <summary>Earlier versions ({earlier.length})</summary>
          <div className={styles.list}>
            {earlier.map((summary) => (
              <SummaryCard key={summary.id} summary={summary} versions={versions} canWrite={canWrite} />
            ))}
          </div>
        </details>
      )}
    </section>
  )
}
