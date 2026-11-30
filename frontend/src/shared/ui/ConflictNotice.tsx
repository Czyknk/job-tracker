import { useEffect, useRef } from 'react'
import styles from './ConflictNotice.module.css'

interface ConflictNoticeProps {
  /** What changed, e.g. "This application". */
  subject: string
  reloading: boolean
  onReload: () => void
}

/**
 * Shown when a save hit a stale version (409). The user's edits stay in the form until they choose to reload,
 * so nothing is thrown away without asking.
 */
export function ConflictNotice({ subject, reloading, onReload }: ConflictNoticeProps) {
  const ref = useRef<HTMLDivElement>(null)

  // The form can be long and the save button is at its end: bring the notice into view
  useEffect(() => {
    ref.current?.focus()
  }, [])

  return (
    <div ref={ref} className={styles.notice} role="alert" tabIndex={-1}>
      <div>
        <p className={styles.title}>{subject} was changed elsewhere</p>
        <p className={styles.message}>
          Someone (maybe you, in another tab) saved it after you opened this form. Reload to see the latest
          version; your unsaved changes here will be lost, so copy anything you want to keep first.
        </p>
      </div>
      <button type="button" className="button-secondary" onClick={onReload} disabled={reloading}>
        {reloading ? 'Reloading...' : 'Reload'}
      </button>
    </div>
  )
}
