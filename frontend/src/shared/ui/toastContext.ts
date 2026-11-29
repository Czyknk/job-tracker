import { createContext } from 'react'

export interface ToastAction {
  label: string
  onAction: () => void
}

export interface ToastOptions {
  message: string
  /** One button next to the message, e.g. "Undo". The toast closes when it is pressed. */
  action?: ToastAction
}

export interface ToastContextValue {
  /** Shows a toast, replacing the one on screen (there is only ever one). */
  show: (options: ToastOptions) => void
  dismiss: () => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)
