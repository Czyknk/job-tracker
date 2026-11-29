import { useEffect, useId, useRef, useState } from 'react'
import styles from './ActionMenu.module.css'

export interface MenuAction {
  label: string
  onSelect: () => void
  /** Destructive actions (delete) are set apart and coloured; they still ask for confirmation themselves. */
  danger?: boolean
  disabled?: boolean
}

interface ActionMenuProps {
  /** Names the menu for screen readers, e.g. "More actions for this application". */
  label: string
  actions: MenuAction[]
}

/**
 * A "⋯" button with less frequent actions. A disclosure (button plus list of buttons): Tab moves through the
 * actions, Escape or a press outside closes it and focus returns to the button.
 */
export function ActionMenu({ label, actions }: ActionMenuProps) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    // Move into the list, so the actions are one Tab (or arrow) away
    containerRef.current?.querySelector<HTMLButtonElement>('li button:not(:disabled)')?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open])

  return (
    <div className={styles.menu} ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`button-secondary ${styles.trigger}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      <ul id={listId} className={styles.list} hidden={!open}>
        {actions.map((action) => (
          <li key={action.label}>
            <button
              type="button"
              className={action.danger ? `${styles.item} ${styles.danger}` : styles.item}
              disabled={action.disabled}
              onClick={() => {
                setOpen(false)
                buttonRef.current?.focus()
                action.onSelect()
              }}
            >
              {action.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
