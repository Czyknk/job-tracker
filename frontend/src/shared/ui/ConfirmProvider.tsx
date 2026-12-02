import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ConfirmContext, type ConfirmOptions } from './confirmContext'
import styles from './ConfirmDialog.module.css'

interface Pending extends ConfirmOptions {
  resolve: (confirmed: boolean) => void
}

/**
 * The confirmation dialog of the whole app, in place of the browser's window.confirm: the app's look, a button
 * that names the action, and a red one for what cannot be undone. A native <dialog> opened with showModal, so the
 * page behind is inert, Escape cancels and focus stays inside; afterwards focus returns to where it was.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  // The element that had focus before the dialog: a "⋯" menu item may be gone by then, its menu button is not
  const returnFocus = useRef<HTMLElement | null>(null)
  const answered = useRef(false)
  const titleId = useId()
  const messageId = useId()

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    answered.current = false
    setPending({ ...options, resolve })
  }), [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!pending || !dialog || dialog.open) return
    dialog.showModal()
    // For a destructive action a stray Enter must not confirm it
    ;(pending.danger ? cancelRef : confirmRef).current?.focus()
  }, [pending])

  function answer(confirmed: boolean) {
    if (!pending || answered.current) return
    answered.current = true
    pending.resolve(confirmed)
    dialogRef.current?.close()
  }

  function handleClose() {
    // Escape or a closed dialog without an answer counts as Cancel
    if (!answered.current) pending?.resolve(false)
    answered.current = true
    setPending(null)
    const target = returnFocus.current
    if (target?.isConnected) target.focus()
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <dialog
          ref={dialogRef}
          className={`modal ${styles.dialog}`}
          aria-labelledby={titleId}
          aria-describedby={pending.message ? messageId : undefined}
          onClose={handleClose}
        >
          <div className="modal-body">
            <div className="modal-header">
              <h2 id={titleId} className={styles.title}>{pending.title}</h2>
              {pending.message && <p id={messageId} className={styles.message}>{pending.message}</p>}
            </div>
            <div className="form-actions">
              <button ref={cancelRef} type="button" className="button-secondary" onClick={() => answer(false)}>
                Cancel
              </button>
              <button
                ref={confirmRef}
                type="button"
                className={pending.danger ? 'button-danger' : 'button-primary'}
                onClick={() => answer(true)}
              >
                {pending.confirmLabel}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  )
}
