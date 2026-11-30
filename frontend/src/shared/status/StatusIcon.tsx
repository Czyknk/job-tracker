import type { ReactNode } from 'react'
import type { RecruitmentStatus } from './status'

// 24x24 outline shapes drawn with the current text colour; the same on every OS, unlike Unicode symbols
const SHAPES: Record<RecruitmentStatus, ReactNode> = {
  // A saved posting
  FOUND: <path d="M6 3h12v18l-6-4-6 4z" />,
  // Sent
  APPLIED: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  // A call
  HR_SCREEN: (
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  ),
  // Code to write
  TECH_TASK: <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  // A conversation
  TECH_INTERVIEW: (
    <>
      <path d="M4 5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
      <path d="M19 9h1a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-1v3l-4-3h-3" />
    </>
  ),
  // The last round
  FINAL_INTERVIEW: <path d="M5 21V4m0 0h12l-2 4 2 4H5" />,
  // An offer on the table
  OFFER_RECEIVED: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  ACCEPTED: <path d="m4 12 5 5L20 6" />,
  REJECTED: <path d="M6 6l12 12M18 6 6 18" />,
  // Pulled back
  WITHDRAWN: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  // Waiting with no answer
  GHOSTED: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
}

/**
 * The symbol of a status, next to its label, so a status never depends on colour alone. Decorative: the label
 * carries the meaning for screen readers.
 */
export function StatusIcon({ status, size = 14 }: { status: RecruitmentStatus, size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: 'none' }}
    >
      {SHAPES[status]}
    </svg>
  )
}
