import { describe, expect, it } from 'vitest'
import type { ApplicationListItem } from '../applications/applicationTypes'
import { attentionCue } from './todayCues'

// 1 December 2026, 15:00 in Warsaw (tests run in Europe/Warsaw)
const NOW = new Date(2026, 11, 1, 15)

/** Only the fields attentionCue reads; the rest of a list row does not matter here. */
function item(change: Partial<ApplicationListItem>): ApplicationListItem {
  return {
    deadline: null,
    dateFound: '2026-12-01',
    lastStatusChangedAt: NOW.toISOString(),
    ...change,
  } as ApplicationListItem
}

describe('attentionCue', () => {
  it.each([
    ['2026-12-01', 'Deadline today'],
    ['2026-12-02', 'Deadline tomorrow'],
    ['2026-12-05', 'Deadline in 4 days'],
  ])('words a deadline on %s as "%s"', (deadline, cue) => {
    expect(attentionCue('DEADLINE_SOON', item({ deadline }), NOW)).toBe(cue)
  })

  it('says "today" for a deadline that is already due', () => {
    expect(attentionCue('DEADLINE_SOON', item({ deadline: '2026-11-30' }), NOW)).toBe('Deadline today')
  })

  it('counts calendar days without a response, with the right plural', () => {
    const daysBefore = (days: number) => new Date(2026, 11, 1 - days, 23).toISOString()
    expect(attentionCue('NO_RESPONSE', item({ lastStatusChangedAt: daysBefore(1) }), NOW)).toBe('No response for 1 day')
    expect(attentionCue('NO_RESPONSE', item({ lastStatusChangedAt: daysBefore(15) }), NOW))
      .toBe('No response for 15 days')
  })

  it('says how long ago an offer not applied to yet was found', () => {
    expect(attentionCue('NOT_APPLIED_YET', item({ dateFound: '2026-12-01' }), NOW)).toBe('Found today')
    expect(attentionCue('NOT_APPLIED_YET', item({ dateFound: '2026-11-30' }), NOW)).toBe('Found 1 day ago')
    expect(attentionCue('NOT_APPLIED_YET', item({ dateFound: '2026-11-24' }), NOW)).toBe('Found 7 days ago')
  })
})
