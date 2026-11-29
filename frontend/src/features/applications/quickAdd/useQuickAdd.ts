import { useContext } from 'react'
import { QuickAddContext, type QuickAddContextValue } from './quickAddContext'

export function useQuickAdd(): QuickAddContextValue {
  const context = useContext(QuickAddContext)
  if (!context) {
    throw new Error('useQuickAdd must be used within QuickAddProvider')
  }
  return context
}
