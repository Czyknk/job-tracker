import { describe, expect, it, vi } from 'vitest'
import { refreshAccessToken } from './authApi'

function tokenResponse(accessToken: string): Response {
  return new Response(JSON.stringify({ accessToken, tokenType: 'Bearer', expiresIn: 900 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** A fetch whose answers the test releases one by one, so requests can overlap. */
function controlledFetch() {
  const pending: ((response: Response) => void)[] = []
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise((resolve) => pending.push(resolve)))
  vi.stubGlobal('fetch', fetch)
  return {
    fetch,
    answer(response: Response) {
      const resolve = pending.shift()
      if (!resolve) throw new Error('No request is waiting for an answer')
      resolve(response)
    },
  }
}

const refreshCalls = (fetch: ReturnType<typeof controlledFetch>['fetch']) =>
  fetch.mock.calls.filter(([url]) => url === '/api/auth/refresh').length

describe('refreshAccessToken', () => {
  it('sends one refresh for concurrent callers, and gives them all its token', async () => {
    const { fetch, answer } = controlledFetch()

    const first = refreshAccessToken()
    const second = refreshAccessToken()
    const third = refreshAccessToken()
    answer(tokenResponse('token-2'))

    const results = await Promise.all([first, second, third])
    expect(results.map((result) => result.accessToken)).toEqual(['token-2', 'token-2', 'token-2'])
    expect(refreshCalls(fetch)).toBe(1)
  })

  it('sends a new refresh once the previous one has finished', async () => {
    const { fetch, answer } = controlledFetch()

    const first = refreshAccessToken()
    answer(tokenResponse('token-2'))
    await first

    const second = refreshAccessToken()
    answer(tokenResponse('token-3'))
    await expect(second).resolves.toMatchObject({ accessToken: 'token-3' })
    expect(refreshCalls(fetch)).toBe(2)
  })

  it('shares a failure with every concurrent caller, then lets the next call try again', async () => {
    const { fetch, answer } = controlledFetch()
    const refused = () => new Response(JSON.stringify({ status: 401, title: 'Unauthorized' }), { status: 401 })

    const first = refreshAccessToken()
    const second = refreshAccessToken()
    answer(refused())
    await expect(first).rejects.toMatchObject({ status: 401 })
    await expect(second).rejects.toMatchObject({ status: 401 })
    expect(refreshCalls(fetch)).toBe(1)

    const retry = refreshAccessToken()
    answer(tokenResponse('token-2'))
    await expect(retry).resolves.toMatchObject({ accessToken: 'token-2' })
    expect(refreshCalls(fetch)).toBe(2)
  })

  it('posts to the refresh endpoint with the cookie, without an access token', async () => {
    const { fetch, answer } = controlledFetch()
    const request = refreshAccessToken()
    answer(tokenResponse('token-2'))
    await request

    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('/api/auth/refresh')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' })
    expect(new Headers(init!.headers).has('Authorization')).toBe(false)
  })
})
