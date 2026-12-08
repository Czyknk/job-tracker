import { describe, expect, it } from 'vitest'
import {
  isFinalStatus,
  nextStatusOptions,
  OPEN_STATUSES,
  PHASES,
  phaseOf,
  RECRUITMENT_STATUSES,
  STATUS_META,
  type RecruitmentStatus,
} from './status'

// The backend's RecruitmentStatus (jobapplication/model): the frontend must agree with these sets, or a list,
// the dashboard and the "Next step" dialog would disagree with what the API accepts
const BACKEND_ORDER: RecruitmentStatus[] = [
  'FOUND', 'APPLIED', 'HR_SCREEN', 'TECH_TASK', 'TECH_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER_RECEIVED',
  'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'GHOSTED',
]
const BACKEND_CLOSED: RecruitmentStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'GHOSTED']
const BACKEND_TERMINAL: RecruitmentStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN']

describe('status sets', () => {
  it('lists every status in the backend pipeline order', () => {
    expect(RECRUITMENT_STATUSES).toEqual(BACKEND_ORDER)
  })

  it('treats the same statuses as closed as the backend, keeping pipeline order for the open ones', () => {
    expect(RECRUITMENT_STATUSES.filter((status) => STATUS_META[status].closed)).toEqual(BACKEND_CLOSED)
    expect(OPEN_STATUSES).toEqual(BACKEND_ORDER.filter((status) => !BACKEND_CLOSED.includes(status)))
  })

  it('treats the same statuses as final (terminal) as the backend: GHOSTED is closed but not final', () => {
    expect(RECRUITMENT_STATUSES.filter(isFinalStatus)).toEqual(BACKEND_TERMINAL)
    expect(isFinalStatus('GHOSTED')).toBe(false)
  })

  it('puts every closed status, and only those, in the closed phase', () => {
    for (const status of RECRUITMENT_STATUSES) {
      expect(phaseOf(status) === 'closed').toBe(STATUS_META[status].closed)
    }
  })

  it('gives every status a phase from PHASES, in pipeline order', () => {
    const phaseOrder = PHASES.map(({ phase }) => phase)
    const positions = RECRUITMENT_STATUSES.map((status) => phaseOrder.indexOf(phaseOf(status)))
    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })
})

describe('nextStatusOptions', () => {
  const END_STATES: RecruitmentStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'GHOSTED']

  it('offers the later stages, skipping allowed, then every end state', () => {
    expect(nextStatusOptions('FOUND')).toEqual([
      'APPLIED', 'HR_SCREEN', 'TECH_TASK', 'TECH_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER_RECEIVED', ...END_STATES,
    ])
    expect(nextStatusOptions('TECH_TASK')).toEqual([
      'TECH_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER_RECEIVED', ...END_STATES,
    ])
  })

  it('makes the following stage the default (first option)', () => {
    expect(nextStatusOptions('APPLIED')[0]).toBe('HR_SCREEN')
    expect(nextStatusOptions('OFFER_RECEIVED')[0]).toBe('ACCEPTED')
  })

  it('never offers going back or staying', () => {
    for (const current of RECRUITMENT_STATUSES.filter((status) => status !== 'GHOSTED')) {
      const position = RECRUITMENT_STATUSES.indexOf(current)
      for (const option of nextStatusOptions(current)) {
        expect(RECRUITMENT_STATUSES.indexOf(option), `${current} → ${option}`).toBeGreaterThan(position)
      }
    }
  })

  it('lets GHOSTED resume at any stage after FOUND, or end otherwise, but not stay ghosted', () => {
    expect(nextStatusOptions('GHOSTED')).toEqual([
      'APPLIED', 'HR_SCREEN', 'TECH_TASK', 'TECH_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER_RECEIVED',
      'ACCEPTED', 'REJECTED', 'WITHDRAWN',
    ])
  })

  it('offers nothing after a final status', () => {
    for (const status of BACKEND_TERMINAL) {
      expect(nextStatusOptions(status)).toEqual([])
    }
  })
})
