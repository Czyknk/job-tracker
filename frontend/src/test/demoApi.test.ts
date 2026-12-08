import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { DEMO_CREDENTIALS } from '../demo/demoMode'
import { DEMO_ACCESS_TOKEN } from '../demo/http'
import { apiFetch } from '../shared/api/http'
import type { Settings } from '../shared/api/settingsApi'
import { countRequests, overrideHandlers } from './demoApi'

// The demo API as the tests' backend (src/test/demoApi.ts, installed by setup.ts). Some tests come in pairs: the
// second checks that what the first changed is gone.

interface Company {
  id: number
  name: string
}

describe('the demo API behind fetch', () => {
  it('answers the app requests, which use relative /api URLs', async () => {
    expect(window.fetch).toBe(globalThis.fetch)
    const token = await apiFetch<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(DEMO_CREDENTIALS),
    })
    expect(token.accessToken).toBe(DEMO_ACCESS_TOKEN)
  })

  it('refuses requests without a token, like the real API', async () => {
    await expect(apiFetch('/companies')).rejects.toMatchObject({ status: 401 })
  })

  it('answers what it does not mock with 501', async () => {
    await expect(apiFetch('/no-such-endpoint', {}, DEMO_ACCESS_TOKEN)).rejects.toMatchObject({ status: 501 })
  })
})

describe('overriding an endpoint', () => {
  const settings: Settings = { staleDays: 1, deadlineDays: 2 }

  it('answers with the override, even before the token check', async () => {
    overrideHandlers(http.get('/api/settings', () => HttpResponse.json(settings)))
    await expect(apiFetch('/settings')).resolves.toEqual(settings)
  })

  it('is gone in the next test', async () => {
    await expect(apiFetch('/settings')).rejects.toMatchObject({ status: 401 })
  })

  it('lets a later override win over an earlier one', async () => {
    overrideHandlers(http.get('/api/settings', () => HttpResponse.json(settings)))
    overrideHandlers(http.get('/api/settings', () => HttpResponse.json({ staleDays: 30, deadlineDays: 3 })))
    await expect(apiFetch('/settings')).resolves.toMatchObject({ staleDays: 30 })
  })

  it('can answer with an error the demo never gives', async () => {
    overrideHandlers(http.post('/api/companies', () => HttpResponse.json(
      { status: 400, title: 'Validation failed', errors: { name: 'must not be blank' } },
      { status: 400 },
    )))
    await expect(apiFetch('/companies', { method: 'POST', body: '{}' }, DEMO_ACCESS_TOKEN)).rejects.toMatchObject({
      status: 400,
      problem: { errors: { name: 'must not be blank' } },
    })
  })
})

describe('counting requests', () => {
  it('counts by method and path', async () => {
    await apiFetch('/companies', {}, DEMO_ACCESS_TOKEN)
    await apiFetch('/companies', {}, DEMO_ACCESS_TOKEN)
    await apiFetch('/auth/refresh', { method: 'POST' }).catch(() => undefined)
    expect(countRequests('GET', '/api/companies')).toBe(2)
    expect(countRequests('get', '/api/companies')).toBe(2)
    expect(countRequests('POST', '/api/auth/refresh')).toBe(1)
    expect(countRequests('DELETE', '/api/companies')).toBe(0)
  })

  it('starts from zero in the next test', () => {
    expect(countRequests('GET', '/api/companies')).toBe(0)
  })
})

describe('the demo data', () => {
  it('keeps a change within a test', async () => {
    const created = await apiFetch<Company>('/companies', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Company From One Test' }),
    }, DEMO_ACCESS_TOKEN)
    const companies = await apiFetch<Company[]>('/companies', {}, DEMO_ACCESS_TOKEN)
    expect(companies.map(({ id }) => id)).toContain(created.id)
  })

  it('is back to the seed in the next test', async () => {
    const companies = await apiFetch<Company[]>('/companies', {}, DEMO_ACCESS_TOKEN)
    expect(companies.map(({ name }) => name)).not.toContain('Test Company From One Test')
  })
})
