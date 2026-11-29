import { formatDateTime } from '../../../shared/dates'
import type { OfferSummaryResponse } from '../../documents/summaryTypes'
import { SUMMARIES_TITLE_ID, type SummaryGeneration } from './useSummaryGeneration'

interface SummariesSectionProps {
  summaries: OfferSummaryResponse[]
  generation: SummaryGeneration
  canWrite: boolean
}

/** AI summaries of the offer, newest first, with "Generate summary". */
export function SummariesSection({ summaries, generation, canWrite }: SummariesSectionProps) {
  return (
    <section className="pipeline-section" aria-labelledby={SUMMARIES_TITLE_ID}>
      <div className="page-header">
        <div>
          <p className="eyebrow">AI</p>
          <h2 id={SUMMARIES_TITLE_ID}>Offer summaries</h2>
        </div>
        {canWrite && (
          <button
            type="button"
            className="button-primary"
            onClick={() => void generation.generate()}
            disabled={generation.generating}
          >
            {generation.generating ? 'Generating...' : 'Generate summary'}
          </button>
        )}
      </div>

      {generation.error && <p className="form-error" role="alert">{generation.error}</p>}

      {summaries.length === 0
        ? <p>No AI summaries have been generated yet.</p>
        : (
          <div className="summary-list">
            {summaries.map((summary) => (
              <article className="summary-card" key={summary.id}>
                <div className="summary-meta">
                  <strong>{summary.modelUsed}</strong>
                  <time dateTime={summary.generatedAt}>
                    {formatDateTime(summary.generatedAt)}
                  </time>
                </div>
                <p>{summary.summaryText}</p>
              </article>
            ))}
          </div>
        )}
    </section>
  )
}
