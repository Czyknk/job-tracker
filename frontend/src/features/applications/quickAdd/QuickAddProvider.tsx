import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { QuickAddDialog } from './QuickAddDialog'
import { QuickAddContext, type QuickAddContextValue } from './quickAddContext'

/** Lets any page open the quick add dialog; the dialog is mounted only while open, so it starts empty. */
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // The element that opened the dialog gets the focus back when it closes (unless the dialog navigated away)
  const opener = useRef<HTMLElement | null>(null)

  const openQuickAdd = useCallback(() => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setOpen(true)
  }, [])

  const close = useCallback((restoreFocus: boolean) => {
    if (!restoreFocus) opener.current = null
    setOpen(false)
  }, [])

  // After the dialog has unmounted
  useEffect(() => {
    if (open) return
    const element = opener.current
    opener.current = null
    if (element?.isConnected) element.focus()
  }, [open])

  const value = useMemo<QuickAddContextValue>(() => ({ openQuickAdd }), [openQuickAdd])

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      {open && <QuickAddDialog onClose={close} />}
    </QuickAddContext.Provider>
  )
}
