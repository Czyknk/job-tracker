import { useEffect, useRef } from 'react'
import { RECRUITMENT_STATUSES, STATUS_META } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import type { RecruitmentStatus, StatusHistoryResponse } from '../applicationTypes'
import styles from './StageStepper.module.css'

/** The pipeline stages in order: everything that does not close the process. */
const STAGES = RECRUITMENT_STATUSES.filter((status) => !STATUS_META[status].closed)

type StageState = 'done' | 'current' | 'upcoming'

interface StageStepperProps {
  currentStatus: RecruitmentStatus
  history: StatusHistoryResponse[]
}

/**
 * FOUND → … → Offer received, with the stages already reached marked. A stage counts as reached when the history
 * has it or a later stage (skipped stages are passed too). An end state (accepted, rejected, …) is shown after
 * the line, because it is not a step of the pipeline.
 */
export function StageStepper({ currentStatus, history }: StageStepperProps) {
  const listRef = useRef<HTMLOListElement>(null)
  const reachedIndex = Math.max(
    0,
    ...history.map((entry) => STAGES.indexOf(entry.status)).filter((index) => index >= 0),
  )
  const ended = STATUS_META[currentStatus].closed
  // With an end state the last reached stage is where the process stopped; otherwise the current status
  const currentIndex = ended ? reachedIndex : STAGES.indexOf(currentStatus)

  function stateOf(index: number): StageState {
    if (index < currentIndex) return 'done'
    if (index === currentIndex) return ended ? 'done' : 'current'
    return 'upcoming'
  }

  // On a narrow screen the line scrolls sideways: centre the current stage. Only the list scrolls;
  // scrollIntoView would also move the page.
  useEffect(() => {
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!list || !current) return
    list.scrollLeft = current.offsetLeft - list.offsetLeft - (list.clientWidth - current.clientWidth) / 2
  }, [currentStatus])

  return (
    <div className={styles.stepper}>
      <ol ref={listRef} className={styles.stages} aria-label="Recruitment stages">
        {STAGES.map((stage, index) => {
          const state = stateOf(index)
          return (
            <li
              key={stage}
              className={`${styles.stage} ${styles[state]}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className={styles.marker} aria-hidden="true">
                {state === 'done' ? '✓' : index + 1}
              </span>
              <span className={styles.label}>{STATUS_META[stage].label}</span>
              {/* The state in words, since the marker alone is visual */}
              <span className="visually-hidden">
                {state === 'done' ? ' (done)' : state === 'current' ? ' (current stage)' : ''}
              </span>
            </li>
          )
        })}
      </ol>
      {ended && (
        <p className={styles.ending}>
          <span className="visually-hidden">Process ended: </span>
          <StatusBadge status={currentStatus} />
        </p>
      )}
    </div>
  )
}
