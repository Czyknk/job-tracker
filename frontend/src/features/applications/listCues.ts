import type { Settings } from '../../shared/api/settingsApi'
import { daysAgo, formatDateTime } from '../../shared/dates'
import { STATUS_META } from '../../shared/status/status'
import type { ApplicationListItem } from './applicationTypes'

export interface RowCue {
  kind: 'deadline' | 'stale' | 'next-step'
  /** Plain text, so the cue never depends on colour alone. */
  label: string
  icon: string
  warning: boolean
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/**
 * Cues for one list row. The rules mirror the server-side filters (staleDays, deadlineWithinDays), so a row with
 * a cue is also found by the matching quick filter. Closed and archived applications need no action, so they
 * get no cues.
 */
export function rowCues(item: ApplicationListItem, settings: Settings | null, now: Date = new Date()): RowCue[] {
  const meta = STATUS_META[item.currentStatus]
  if (item.archived || meta.closed) return []

  const cues: RowCue[] = []

  if (item.deadline && settings) {
    const daysLeft = -daysAgo(item.deadline, now)
    if (daysLeft < 0) {
      cues.push({ kind: 'deadline', icon: '⏰', label: 'Deadline passed', warning: true })
    } else if (daysLeft <= settings.deadlineDays) {
      const when = daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${plural(daysLeft, 'day')}`
      cues.push({ kind: 'deadline', icon: '⏰', label: `Deadline ${when}`, warning: true })
    }
  }

  if (settings && item.currentStatus !== 'FOUND') {
    const waiting = daysAgo(item.lastStatusChangedAt, now)
    if (waiting >= settings.staleDays) {
      cues.push({ kind: 'stale', icon: '⌛', label: `No response for ${plural(waiting, 'day')}`, warning: true })
    }
  }

  if (item.nextStepAt) {
    const overdue = daysAgo(item.nextStepAt, now) > 0
    cues.push({
      kind: 'next-step',
      icon: '→',
      label: overdue
        ? `Next step was on ${formatDateTime(item.nextStepAt)}`
        : `Next: ${item.nextStepNote ? `${item.nextStepNote}, ` : ''}${formatDateTime(item.nextStepAt)}`,
      warning: overdue,
    })
  }

  return cues
}
