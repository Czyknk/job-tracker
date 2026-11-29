import { daysAgo } from '../../shared/dates'
import type { ApplicationListItem } from '../applications/applicationTypes'
import type { AttentionReason } from './dashboardTypes'

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/** Why an application needs attention, in words, for the reason it is listed under. */
export function attentionCue(reason: AttentionReason, item: ApplicationListItem, now: Date = new Date()): string {
  switch (reason) {
    case 'DEADLINE_SOON': {
      const daysLeft = item.deadline ? -daysAgo(item.deadline, now) : 0
      if (daysLeft <= 0) return 'Deadline today'
      return daysLeft === 1 ? 'Deadline tomorrow' : `Deadline in ${plural(daysLeft, 'day')}`
    }
    case 'NO_RESPONSE':
      return `No response for ${plural(daysAgo(item.lastStatusChangedAt, now), 'day')}`
    case 'NOT_APPLIED_YET': {
      const found = daysAgo(item.dateFound, now)
      return found === 0 ? 'Found today' : `Found ${plural(found, 'day')} ago`
    }
  }
}
