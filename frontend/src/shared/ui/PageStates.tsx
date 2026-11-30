import type { ReactNode } from 'react'
import styles from './PageStates.module.css'

/** Placeholder rows while data loads. The label is for screen readers; sighted users see the skeleton. */
export function LoadingState({ label, rows = 3 }: { label: string, rows?: number }) {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={styles.skeleton} aria-hidden="true" />
      ))}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  message?: string
  /** Usually a link or button that fills the gap, e.g. "Add application" or "Clear filters". */
  action?: ReactNode
}

/** Nothing to show yet, or nothing matches the filters. */
export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className={styles.panel}>
      <p className={styles.title}>{title}</p>
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.actions}>{action}</div>}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message: string
  /** Shows a "Try again" button; leave it out when retrying cannot help (e.g. not found). */
  onRetry?: () => void
  action?: ReactNode
}

/** Loading failed. Errors of individual actions stay inline next to the action instead. */
export function ErrorState({ title = 'Something went wrong', message, onRetry, action }: ErrorStateProps) {
  return (
    <div className={`${styles.panel} ${styles.error}`} role="alert">
      <p className={styles.title}>{title}</p>
      <p className={styles.message}>{message}</p>
      {(onRetry || action) && (
        <div className={styles.actions}>
          {onRetry && (
            <button type="button" className="button-secondary" onClick={onRetry}>Try again</button>
          )}
          {action}
        </div>
      )}
    </div>
  )
}
