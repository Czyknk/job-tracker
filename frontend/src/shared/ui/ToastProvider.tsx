import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ToastContext, type ToastContextValue, type ToastOptions } from './toastContext'
import styles from './Toast.module.css'

/** Long enough to read the message and reach "Undo" with a keyboard. */
const VISIBLE_MS = 8000

interface ShownToast extends ToastOptions {
  /** Distinguishes two toasts with the same text, so showing one again restarts the timer. */
  id: number
}

/**
 * A single toast at the bottom of the screen. It hides itself after a few seconds, but not while the pointer is
 * over it or focus is inside it, so an action like "Undo" cannot disappear under the user's hand.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ShownToast | null>(null)
  const [paused, setPaused] = useState(false)

  const show = useCallback((options: ToastOptions) => {
    setToast((current) => ({ ...options, id: (current?.id ?? 0) + 1 }))
  }, [])
  const dismiss = useCallback(() => setToast(null), [])

  useEffect(() => {
    if (!toast || paused) return
    const timer = window.setTimeout(() => setToast(null), VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [toast, paused])

  const value = useMemo<ToastContextValue>(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* The live region stays in the page, so screen readers announce each new message */}
      <div className={styles.region} role="status" aria-live="polite">
        {toast && (
          <div
            key={toast.id}
            className={styles.toast}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
            }}
          >
            <span className={styles.message}>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  setToast(null)
                  setPaused(false)
                  toast.action?.onAction()
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              className={styles.close}
              aria-label="Dismiss"
              onClick={() => {
                setToast(null)
                setPaused(false)
              }}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
