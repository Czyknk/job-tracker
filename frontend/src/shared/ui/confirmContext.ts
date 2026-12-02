import { createContext } from 'react'

export interface ConfirmOptions {
  /** What is about to happen, as a question: "Delete this application?" */
  title: string
  /** What it means: what else goes with it, whether it can be undone. */
  message?: string
  /** The confirming button says what it does ("Delete application"), not "OK". */
  confirmLabel: string
  /** A destructive action: the confirming button is red, and Cancel has the focus when the dialog opens. */
  danger?: boolean
}

/** Asks in the app's own dialog; resolves to true when confirmed, false when cancelled or closed. */
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)
