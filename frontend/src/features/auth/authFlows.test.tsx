import { screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { DEMO_CREDENTIALS } from '../../demo/demoMode'
import { countRequests, overrideHandlers } from '../../test/demoApi'
import { renderApp } from '../../test/renderApp'

// Signing in and out, and an expired session, through the whole app (AuthProvider, ProtectedRoute, apiFetch)

const unauthorized = () => HttpResponse.json({ status: 401, title: 'Unauthorized' }, { status: 401 })

/** Refuses the first GET to the path with 401, as if its token had just expired; later ones go on to the demo. */
function expiresOnce(path: string) {
  let refused = false
  return http.get(path, () => {
    if (refused) return undefined
    refused = true
    return unauthorized()
  })
}

/** The page heading, the h1. */
function pageHeading(name: string) {
  return screen.findByRole('heading', { level: 1, name })
}

describe('signing in', () => {
  it('shows why a wrong password is refused, and stays on the login page', async () => {
    const { user } = await renderApp({ signedIn: false })
    await user.type(screen.getByLabelText('Email'), DEMO_CREDENTIALS.email)
    await user.type(screen.getByLabelText('Password'), 'not-the-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('goes back to the page asked for, with its filters', async () => {
    const { user } = await renderApp({ at: '/applications?view=all', signedIn: false })
    await user.type(screen.getByLabelText('Email'), DEMO_CREDENTIALS.email)
    await user.type(screen.getByLabelText('Password'), DEMO_CREDENTIALS.password)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await pageHeading('Applications')
    expect(screen.getByRole('link', { name: 'All', current: 'page' })).toBeInTheDocument()
  })
})

describe('signing out', () => {
  it('ends the session: the login page, and a reload does not restore it', async () => {
    const { user, unmount } = await renderApp()
    await pageHeading('Today')
    // The sidebar and the phone's bottom bar both have the button
    await user.click(screen.getAllByRole('button', { name: 'Sign out' })[0])
    await pageHeading('Sign in')
    expect(countRequests('POST', '/api/auth/logout')).toBe(1)

    unmount()
    await renderApp({ signedIn: false })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })
})

describe('an expired access token', () => {
  it('is renewed once for requests that fail together, and the page loads', async () => {
    // The applications page asks for the list and the settings at once; both meet the expired token
    overrideHandlers(
      // A slow refresh, so the second 401 arrives while the first renewal is still on its way
      http.post('/api/auth/refresh', async () => {
        await delay(50)
      }),
      expiresOnce('/api/applications'),
      expiresOnce('/api/settings'),
    )
    await renderApp({ at: '/applications' })
    await pageHeading('Applications')

    // The settings request is repeated once the renewal is done (StrictMode's second list request may already
    // have filled the list by then, so wait for the repeat, not for the list)
    await waitFor(() => expect(countRequests('GET', '/api/settings')).toBe(2))
    // One refresh restored the session on start, one renewed the expired token for both refused requests
    expect(countRequests('POST', '/api/auth/refresh')).toBe(2)
    expect(within(screen.getByRole('main')).getAllByRole('listitem').length).toBeGreaterThan(0)
  })

  it('sends the user to the login page when the session cannot be renewed', async () => {
    const { user } = await renderApp()
    await pageHeading('Today')
    // From now on the session is gone: every refresh and the companies list are refused
    overrideHandlers(
      http.post('/api/auth/refresh', unauthorized),
      http.get('/api/companies', unauthorized),
    )
    await user.click(screen.getByRole('link', { name: 'Companies' }))
    await pageHeading('Sign in')
  })
})
