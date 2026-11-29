import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { QuickAddDialog } from './QuickAddDialog'
import { QuickAddContext, type QuickAddContextValue } from './quickAddContext'

/** Lets any page open the quick add dialog; the dialog is mounted only while open, so it starts empty. */
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // The element that opened the dialog gets the focus back when it closes
  const [opener, setOpener] = useState<HTMLElement | null>(null)

  const openQuickAdd = useCallback(() => {
    setOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setOpen(true)
  }, [])

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) requestAnimationFrame(() => opener?.focus())
  }, [opener])

  const value = useMemo<QuickAddContextValue>(() => ({ openQuickAdd }), [openQuickAdd])

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      {open && <QuickAddDialog onClose={close} />}
    </QuickAddContext.Provider>
  )
}
