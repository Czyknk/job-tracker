import { vi } from 'vitest'
import { DEMO_ACCESS_TOKEN } from '../demo/http'
import { apiFetch } from '../shared/api/http'
import type { Schemas } from '../shared/api/schemas'
import { toIsoDate } from '../shared/dates'
import { NOW } from './renderApp'

type Application = Schemas['JobApplicationResponse']
type Status = Application['currentStatus']

/** An instant some days before NOW, at a local hour. */
export function daysAgo(days: number, hour = 10): string {
  return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days, hour).toISOString()
}

/** A local date some days from NOW ("2026-12-02" for 1). */
export function inDays(days: number): string {
  return toIsoDate(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + days))
}

interface NewApplication extends Partial<Schemas['CreateJobApplicationRequest']> {
  /** Later stages after FOUND (and APPLIED, if dateApplied is given), as [status, instant]. */
  stages?: [Status, string][]
}

/**
 * Adds an application to the demo data through its API, before or after renderApp, with the clock at NOW: a test
 * gets rows it knows instead of relying on the seed. Returns it as the API does.
 */
export async function addApplication({ stages = [], ...request }: NewApplication): Promise<Application> {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  const send = <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }, DEMO_ACCESS_TOKEN)

  const created = await send<Application>('/applications', { companyName: 'Test Company', ...request })
  for (const [status, changedAt] of stages) {
    await send(`/applications/${created.id}/status`, { status, changedAt })
  }
  return created
}
