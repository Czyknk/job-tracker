import { useContext } from 'react'
import { ConfirmContext, type Confirm } from './confirmContext'

/** const confirm = useConfirm(); if (!(await confirm({ title, confirmLabel, danger: true }))) return */
export function useConfirm(): Confirm {
  const context = useContext(ConfirmContext)
  if (!context) {
    throw new Error('useConfirm must be used within ConfirmProvider')
  }
  return context
}
