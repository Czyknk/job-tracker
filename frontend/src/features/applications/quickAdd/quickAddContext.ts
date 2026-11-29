import { createContext } from 'react'

export interface QuickAddContextValue {
  /** Opens the quick add dialog (only for users who may write). */
  openQuickAdd: () => void
}

export const QuickAddContext = createContext<QuickAddContextValue | null>(null)
