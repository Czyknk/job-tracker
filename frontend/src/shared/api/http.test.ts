import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  apiFetch,
  ApiError,
  fieldErrors,
  isAiUnavailable,
  isNotFound,
  isStaleVersion,
  problemMessage,
  setSessionHandler,
} from './http'
import type { ProblemDetail } from './types'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function problem(status: number, title: string, extra: Partial<ProblemDetail> = {}): Response {
  return json({ status, title, ...extra }, status)
}

/** Replaces fetch with a mock answering with the given responses in turn; restored after each test. */
function mockFetch(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>()
  for (const response of responses) fetch.mockResolvedValueOnce(response)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function sent(fetch: ReturnType<typeof mockFetch>, call = 0) {
  const [url, init] = fetch.mock.calls[call]
  return { url, init: init!, headers: new Headers(init!.headers) }
}

afterEach(() => {
  setSessionHandler(null)
})

describe('requests', () => {
  it('goes to /api with the cookies, the token and a JSON body', async () => {
    const fetch = mockFetch(json({ id: 1 }))
    await apiFetch('/companies', { method: 'POST', body: JSON.stringify({ name: 'Acme' }) }, 'token-1')
    const { url, init, headers } = sent(fetch)
    expect(url).toBe('/api/companies')
    expect(init.credentials).toBe('include')
    expect(headers.get('Authorization')).toBe('Bearer token-1')
    expect(headers.get('Content-Type')).toBe('application/json')
  })

  it('sends no token without one, and no content type without a body', async () => {
    const fetch = mockFetch(json({}))
    await apiFetch('/settings')
    const { headers } = sent(fetch)
    expect(headers.has('Authorization')).toBe(false)
    expect(headers.has('Content-Type')).toBe(false)
  })

  it('leaves the content type of an upload to the browser (multipart boundary)', async () => {
    const fetch = mockFetch(json({}))
    await apiFetch('/documents/upload', { method: 'POST', body: new FormData() }, 'token-1')
    expect(sent(fetch).headers.has('Content-Type')).toBe(false)
  })

  it('keeps a content type the caller set', async () => {
    const fetch = mockFetch(json({}))
    await apiFetch('/notes', { method: 'PUT', body: 'text', headers: { 'Content-Type': 'text/plain' } })
    expect(sent(fetch).headers.get('Content-Type')).toBe('text/plain')
  })
})

describe('responses', () => {
  it('returns the JSON body', async () => {
    mockFetch(json({ id: 7, name: 'Acme' }))
    await expect(apiFetch('/companies/7')).resolves.toEqual({ id: 7, name: 'Acme' })
  })

  it('returns nothing for 204 No Content', async () => {
    mockFetch(new Response(null, { status: 204 }))
    await expect(apiFetch('/companies/7', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('turns an RFC 9457 problem into an ApiError', async () => {
    mockFetch(problem(404, 'Not Found', { detail: 'Company 7 not found' }))
    const error = await apiFetch('/companies/7').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, message: 'Company 7 not found', problem: { title: 'Not Found' } })
  })

  it('makes a problem from the status when the error body is not JSON (a proxy page)', async () => {
    mockFetch(new Response('<h1>500 Internal Server Error</h1>', { status: 500, statusText: 'Internal Server Error' }))
    await expect(apiFetch('/companies')).rejects.toMatchObject({
      status: 500,
      problem: { title: 'Request failed', status: 500, detail: 'Internal Server Error' },
    })
  })

  it.each([
    [502, 'Bad Gateway'],
    [503, 'Service Unavailable'],
    [504, 'Gateway Timeout'],
  ])('says the server is not responding when a proxy answers %i for it', async (status, statusText) => {
    mockFetch(new Response(`<h1>${status} ${statusText}</h1>`, { status, statusText }))
    await expect(apiFetch('/companies')).rejects.toMatchObject({
      status,
      problem: { detail: 'The server is not responding. Try again in a moment.' },
    })
  })

  it('keeps the API\'s own problem for those statuses (e.g. no AI provider)', async () => {
    const problem = { status: 503, title: 'AI unavailable', detail: 'No AI provider is set up' }
    mockFetch(Response.json(problem, { status: 503 }))
    await expect(apiFetch('/companies')).rejects.toMatchObject({ problem: { detail: 'No AI provider is set up' } })
  })

  it('gives the status when there is no status text either (HTTP/2)', async () => {
    mockFetch(new Response('<h1>Teapot</h1>', { status: 418 }))
    await expect(apiFetch('/companies')).rejects.toMatchObject({
      problem: { detail: 'The server answered with status 418.' },
    })
  })
})

describe('an expired access token', () => {
  it('renews the session once and repeats the request with the new token', async () => {
    const fetch = mockFetch(problem(401, 'Unauthorized'), json({ id: 1 }))
    const renew = vi.fn().mockResolvedValue('token-2')
    setSessionHandler({ renew })

    await expect(apiFetch('/companies/1', {}, 'token-1')).resolves.toEqual({ id: 1 })
    expect(renew).toHaveBeenCalledExactlyOnceWith('token-1')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(sent(fetch, 1).headers.get('Authorization')).toBe('Bearer token-2')
  })

  it('repeats a request with a body with the same body', async () => {
    const fetch = mockFetch(problem(401, 'Unauthorized'), json({}))
    setSessionHandler({ renew: async () => 'token-2' })
    const body = JSON.stringify({ name: 'Acme' })
    await apiFetch('/companies', { method: 'POST', body }, 'token-1')
    expect(sent(fetch, 1).init).toMatchObject({ method: 'POST', body })
  })

  it('fails with the 401 when the session cannot be renewed', async () => {
    const fetch = mockFetch(problem(401, 'Unauthorized'))
    setSessionHandler({ renew: async () => null })
    await expect(apiFetch('/companies', {}, 'token-1')).rejects.toMatchObject({ status: 401 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('does not loop when the repeated request is refused too', async () => {
    const fetch = mockFetch(problem(401, 'Unauthorized'), problem(401, 'Unauthorized'))
    const renew = vi.fn().mockResolvedValue('token-2')
    setSessionHandler({ renew })
    await expect(apiFetch('/companies', {}, 'token-1')).rejects.toMatchObject({ status: 401 })
    expect(renew).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('is not renewed for a request without a token (a wrong password at login)', async () => {
    mockFetch(problem(401, 'Unauthorized', { detail: 'Invalid email or password' }))
    const renew = vi.fn()
    setSessionHandler({ renew })
    await expect(apiFetch('/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({ status: 401 })
    expect(renew).not.toHaveBeenCalled()
  })

  it('is not renewed before AuthProvider registers its handler', async () => {
    mockFetch(problem(401, 'Unauthorized'))
    await expect(apiFetch('/companies', {}, 'token-1')).rejects.toMatchObject({ status: 401 })
  })

  it('is not renewed for 403, which a new token would not change', async () => {
    mockFetch(problem(403, 'Forbidden'))
    const renew = vi.fn()
    setSessionHandler({ renew })
    await expect(apiFetch('/companies', { method: 'POST', body: '{}' }, 'token-1'))
      .rejects.toMatchObject({ status: 403 })
    expect(renew).not.toHaveBeenCalled()
  })
})

describe('error helpers', () => {
  const apiError = (status: number, extra: Partial<ProblemDetail> = {}) =>
    new ApiError({ status, title: 'Title', ...extra })

  it('give the problem detail, else its title, else the fallback', () => {
    expect(problemMessage(apiError(400, { detail: 'Name is required' }), 'Fallback')).toBe('Name is required')
    expect(problemMessage(apiError(400), 'Fallback')).toBe('Title')
    expect(problemMessage(new TypeError('Failed to fetch'), 'Fallback')).toBe('Fallback')
  })

  it('give the field messages of a validation problem instead of its detail, which does not say what is wrong', () => {
    const validation = apiError(400, {
      title: 'Validation failed',
      detail: 'Request validation failed',
      errors: { position: 'must not be blank', 'salary.currency': 'must be a 3-letter currency code, e.g. PLN' },
    })
    expect(problemMessage(validation, 'Fallback'))
      .toBe('position: must not be blank; salary.currency: must be a 3-letter currency code, e.g. PLN')
    // Without any field message there is nothing better than the detail
    expect(problemMessage(apiError(400, { detail: 'Request validation failed', errors: {} }), 'Fallback'))
      .toBe('Request validation failed')
  })

  it('give the messages of single fields from a validation problem', () => {
    const validation = apiError(400, { title: 'Validation failed', errors: { name: 'must not be blank' } })
    expect(fieldErrors(validation)).toEqual({ name: 'must not be blank' })
    expect(fieldErrors(apiError(400, { detail: 'dateApplied cannot be before dateFound' }))).toEqual({})
    expect(fieldErrors(new TypeError('Failed to fetch'))).toEqual({})
  })

  it('give a copy of the field messages, so changing it leaves the error as it was', () => {
    const validation = apiError(400, { errors: { name: 'must not be blank' } })
    fieldErrors(validation).name = 'changed'
    expect(validation.problem.errors).toEqual({ name: 'must not be blank' })
  })

  it('recognise a missing resource', () => {
    expect(isNotFound(apiError(404))).toBe(true)
    expect(isNotFound(apiError(400))).toBe(false)
    expect(isNotFound(new Error('404'))).toBe(false)
  })

  it('recognise an outdated version and a server without AI by their problem type, not the status', () => {
    expect(isStaleVersion(apiError(409, { type: 'urn:job-tracker:problem:stale-version' }))).toBe(true)
    expect(isStaleVersion(apiError(409, { type: 'urn:job-tracker:problem:duplicate' }))).toBe(false)
    expect(isAiUnavailable(apiError(503, { type: 'urn:job-tracker:problem:ai-unavailable' }))).toBe(true)
    expect(isAiUnavailable(apiError(503))).toBe(false)
  })
})
