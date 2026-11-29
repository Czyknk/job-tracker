import { useEffect, useRef } from 'react'
import { PHASES, phaseOf, STATUS_META, type StatusPhase } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import type { RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'
import styles from './StageStepper.module.css'

type PhaseState = 'done' | 'current' | 'upcoming' | 'skipped'

const PHASE_ORDER = PHASES.map((item) => item.phase)

function phaseIndex(phase: StatusPhase): number {
  return PHASE_ORDER.indexOf(phase)
}

interface StageStepperProps {
  currentStatus: RecruitmentStatus
  history: StatusHistoryResponse[]
}

/**
 * Where the process is, by phase: Found → Applied → Interviewing → Offer → Closed. Under the line, the interview
 * stages as they actually happened (a process may have only an HR screen, or two tech interviews), instead of
 * every possible stage. A closed process shows its outcome in the last phase; phases it never reached are
 * marked as skipped rather than "still to come".
 */
export function StageStepper({ currentStatus, history }: StageStepperProps) {
  const listRef = useRef<HTMLOListElement>(null)
  const currentPhase = phaseOf(currentStatus)
  const ended = currentPhase === 'closed'
  // The furthest phase before closing that the history reached (FOUND is always there)
  const reachedIndex = Math.max(
    0,
    ...history.map((entry) => phaseOf(entry.status)).filter((phase) => phase !== 'closed').map(phaseIndex),
  )

  function stateOf(phase: StatusPhase): PhaseState {
    const index = phaseIndex(phase)
    if (phase === 'closed') return ended ? 'current' : 'upcoming'
    if (ended) return index <= reachedIndex ? 'done' : 'skipped'
    const currentIndex = phaseIndex(currentPhase)
    if (index < currentIndex) return 'done'
    return index === currentIndex ? 'current' : 'upcoming'
  }

  // The interview stages in the order they happened; a repeated one (a second tech interview) is counted
  const interviewStages: { status: RecruitmentStatus, count: number }[] = []
  for (const entry of history) {
    if (phaseOf(entry.status) !== 'interviewing') continue
    const existing = interviewStages.find((stage) => stage.status === entry.status)
    if (existing) existing.count += 1
    else interviewStages.push({ status: entry.status, count: 1 })
  }

  // On a narrow screen the line scrolls sideways: centre the current phase. Only the list scrolls;
  // scrollIntoView would also move the page.
  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!list || !current) return
    list.scrollLeft = current.offsetLeft - list.offsetLeft - (list.clientWidth - current.clientWidth) / 2
  }, [currentStatus])

  return (
    <div className={styles.stepper}>
      <ol ref={listRef} className={styles.phases} aria-label="Recruitment phases">
        {PHASES.map(({ phase, label }, index) => {
          const state = stateOf(phase)
          return (
            <li
              key={phase}
              className={`${styles.phase} ${styles[state]}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className={styles.marker} aria-hidden="true">
                {phase === 'closed' && ended
                  // The outcome, not a step number: nothing comes after it
                  ? STATUS_META[currentStatus].icon
                  : state === 'done' ? '✓' : state === 'skipped' ? '–' : index + 1}
              </span>
              {phase === 'closed' && ended ? (
                <StatusBadge status={currentStatus} />
              ) : (
                <span className={styles.label}>{label}</span>
              )}
              {/* The state in words, since the marker alone is visual */}
              <span className="visually-hidden">
                {{ done: ' (done)', current: ' (current phase)', skipped: ' (skipped)', upcoming: '' }[state]}
              </span>
            </li>
          )
        })}
      </ol>

      {interviewStages.length > 0 && (
        <p className={styles.stages}>
          <span className={styles.stagesTitle}>Interview stages:</span>
          {interviewStages.map(({ status, count }) => {
            const now = status === currentStatus
            return (
              <span key={status} className={now ? `${styles.stage} ${styles.stageNow}` : styles.stage}>
                <span aria-hidden="true">{STATUS_META[status].icon}</span> {STATUS_META[status].label}
                {count > 1 && <span className={styles.count}> ×{count}</span>}
                {now && <span className="visually-hidden"> (current stage)</span>}
              </span>
            )
          })}
        </p>
      )}
    </div>
  )
}
