import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, isStaleVersion } from '../../shared/api/http'
import type { Schemas } from '../../shared/api/schemas'
import { DEMO_CREDENTIALS } from '../demoMode'
import { DEMO_ACCESS_TOKEN } from '../http'

// The demo handlers through the app's own apiFetch, as the app calls them: the rules the real API enforces (status
// changes, optimistic locking, the history timeline) must hold in the demo too. "Now" is 1 December 2026, 15:00 in
// Warsaw; the seed is dated from it.

type Application = Schemas['JobApplicationResponse']
type HistoryEntry = Schemas['StatusHistoryResponse']

const NOW = new Date(2026, 11, 1, 15)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

/** A request as the signed-in demo user. */
function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return apiFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, DEMO_ACCESS_TOKEN)
}

/** A new application of its own, so a test does not depend on the seed. */
function create(change: Partial<Schemas['CreateJobApplicationRequest']> = {}): Promise<Application> {
  return call<Application>('/applications', 'POST', {
    companyName: 'Test Company',
    position: 'Java developer',
    ...change,
  })
}

function changeStatus(id: number, status: HistoryEntry['status'], changedAt?: string) {
  return call<HistoryEntry>(`/applications/${id}/status`, 'POST', { status, changedAt })
}

function history(id: number): Promise<HistoryEntry[]> {
  return call<HistoryEntry[]>(`/applications/${id}/history`)
}

/** The body of a full update (PUT) from what was read, with changes. */
function updateOf(application: Application, change: Partial<Schemas['UpdateJobApplicationRequest']> = {}) {
  const { companyId, position, source, version, dateFound, dateApplied } = application
  return { companyId, position, source, version, dateFound, dateApplied, ...change }
}

describe('signing in', () => {
  it('refuses a wrong password and names the demo account', async () => {
    const wrongPassword = JSON.stringify({ ...DEMO_CREDENTIALS, password: 'x' })
    await expect(apiFetch('/auth/login', { method: 'POST', body: wrongPassword }))
      .rejects.toMatchObject({ status: 401, message: expect.stringContaining(DEMO_CREDENTIALS.email) })
  })

  it('keeps a session until logout, which refresh needs', async () => {
    await expect(apiFetch('/auth/refresh', { method: 'POST' })).rejects.toMatchObject({ status: 401 })
    await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(DEMO_CREDENTIALS) })
    await expect(apiFetch('/auth/refresh', { method: 'POST' }))
      .resolves.toMatchObject({ accessToken: DEMO_ACCESS_TOKEN })
    await apiFetch('/auth/logout', { method: 'POST' })
    await expect(apiFetch('/auth/refresh', { method: 'POST' })).rejects.toMatchObject({ status: 401 })
  })

  it('tells who is signed in', async () => {
    await expect(call('/auth/me')).resolves.toMatchObject({ email: DEMO_CREDENTIALS.email, role: 'ADMIN' })
  })
})

describe('creating an application', () => {
  it('starts it as FOUND today, at version 0', async () => {
    await expect(create()).resolves.toMatchObject({
      currentStatus: 'FOUND', dateFound: '2026-12-01', dateApplied: null, version: 0, companyName: 'Test Company',
    })
  })

  it('records an application date as APPLIED in the history', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-22' })
    expect(created).toMatchObject({ currentStatus: 'APPLIED', dateFound: '2026-11-20', dateApplied: '2026-11-22' })
    expect((await history(created.id)).map(({ status }) => status)).toEqual(['FOUND', 'APPLIED'])
  })

  it('refuses a blank position and applying before finding', async () => {
    await expect(create({ position: '  ' })).rejects.toMatchObject({ status: 400 })
    await expect(create({ dateFound: '2026-11-20', dateApplied: '2026-11-19' })).rejects.toMatchObject({ status: 400 })
  })

  it('answers 404 for an application that does not exist', async () => {
    await expect(call('/applications/999999')).rejects.toMatchObject({ status: 404 })
  })
})

describe('optimistic locking', () => {
  it('saves an update made from the current version, and moves the version on', async () => {
    const created = await create()
    const update = updateOf(created, { position: 'Kotlin developer' })
    const updated = await call<Application>(`/applications/${created.id}`, 'PUT', update)
    expect(updated).toMatchObject({ position: 'Kotlin developer', version: created.version + 1 })
  })

  it('refuses an update made from an older version, as a stale version the app recognises', async () => {
    const created = await create()
    await call(`/applications/${created.id}`, 'PUT', updateOf(created, { position: 'First edit' }))
    const error = await call(`/applications/${created.id}`, 'PUT', updateOf(created, { position: 'Second edit' }))
      .catch((caught: unknown) => caught)
    expect(error).toMatchObject({ status: 409 })
    expect(isStaleVersion(error)).toBe(true)
    await expect(call(`/applications/${created.id}`)).resolves.toMatchObject({ position: 'First edit' })
  })

  it('pushes edited dates back into the history', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-22' })
    await call(`/applications/${created.id}`, 'PUT', updateOf(created, { dateFound: '2026-11-18', dateApplied: null }))
    expect((await history(created.id)).map(({ status }) => status)).toEqual(['FOUND'])
    await expect(call(`/applications/${created.id}`))
      .resolves.toMatchObject({ dateFound: '2026-11-18', dateApplied: null })
  })
})

describe('status changes', () => {
  it('moves the application on and keeps the history in order', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    await changeStatus(created.id, 'HR_SCREEN')
    await expect(call(`/applications/${created.id}`)).resolves.toMatchObject({ currentStatus: 'HR_SCREEN' })
    expect((await history(created.id)).map(({ status }) => status)).toEqual(['FOUND', 'APPLIED', 'HR_SCREEN'])
  })

  it('allows nothing after a final status', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    await changeStatus(created.id, 'REJECTED')
    await expect(changeStatus(created.id, 'HR_SCREEN')).rejects.toMatchObject({
      status: 409, message: expect.stringContaining('final status'),
    })
  })

  it('lets a ghosted application move on', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    await changeStatus(created.id, 'GHOSTED')
    await expect(changeStatus(created.id, 'HR_SCREEN')).resolves.toMatchObject({ status: 'HR_SCREEN' })
  })

  it('refuses a final status backdated before a later stage', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    await changeStatus(created.id, 'HR_SCREEN', new Date(2026, 10, 28, 10).toISOString())
    await expect(changeStatus(created.id, 'REJECTED', new Date(2026, 10, 25, 10).toISOString()))
      .rejects.toMatchObject({ status: 409, message: 'A final status must be the last history entry' })
  })

  it('refuses a change dated in the future', async () => {
    const created = await create()
    await expect(changeStatus(created.id, 'APPLIED', new Date(2026, 11, 2, 10).toISOString()))
      .rejects.toMatchObject({ status: 400 })
  })
})

describe('marking as applied', () => {
  it('turns FOUND into APPLIED, once', async () => {
    const created = await create({ dateFound: '2026-11-20' })
    await expect(call(`/applications/${created.id}/apply`, 'POST', {}))
      .resolves.toMatchObject({ currentStatus: 'APPLIED', dateApplied: '2026-12-01' })
    await expect(call(`/applications/${created.id}/apply`, 'POST', {})).rejects.toMatchObject({ status: 409 })
  })
})

describe('correcting the history', () => {
  it('refuses a correction that leaves a final status before a later stage', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    await changeStatus(created.id, 'HR_SCREEN', new Date(2026, 10, 25, 10).toISOString())
    const applied = (await history(created.id)).find(({ status }) => status === 'APPLIED')!
    await expect(call(`/applications/${created.id}/history/${applied.id}`, 'PUT', {
      status: 'REJECTED', changedAt: applied.changedAt,
    })).rejects.toMatchObject({ status: 409, message: 'Rejected ends the process, so it must be the last entry' })
    await expect(call(`/applications/${created.id}`)).resolves.toMatchObject({ currentStatus: 'HR_SCREEN' })
  })

  it('keeps the FOUND entry', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    const found = (await history(created.id))[0]
    await expect(call(`/applications/${created.id}/history/${found.id}`, 'DELETE'))
      .rejects.toMatchObject({ status: 409 })
  })

  it('updates the application when an entry is removed', async () => {
    const created = await create({ dateFound: '2026-11-20', dateApplied: '2026-11-21' })
    const applied = (await history(created.id)).find(({ status }) => status === 'APPLIED')!
    await call(`/applications/${created.id}/history/${applied.id}`, 'DELETE')
    await expect(call(`/applications/${created.id}`))
      .resolves.toMatchObject({ currentStatus: 'FOUND', dateApplied: null })
  })
})
