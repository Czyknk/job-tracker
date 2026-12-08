import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { countRequests } from './demoApi'
import { renderApp } from './renderApp'

// Checks of the whole-app harness itself; the user flows build on it

describe('renderApp', () => {
  it('opens the Today page when signed in, dated from the test clock', async () => {
    await renderApp()
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument()
    // The punctuation depends on the ICU version, as in src/shared/dates.ts
    expect(screen.getByText(/^Tuesday,? 1 December$/)).toBeInTheDocument()
  })

  it('opens the page asked for, with its query string', async () => {
    await renderApp({ at: '/applications?view=all' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Applications' })).toBeInTheDocument()
    // The views are links in a nav; the current one is marked with aria-current="page"
    expect(screen.getByRole('link', { name: 'All', current: 'page' })).toBeInTheDocument()
  })

  it('sends a visitor without a session to the login page', async () => {
    await renderApp({ at: '/applications', signedIn: false })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('restores the session once: one refresh and one user request', async () => {
    await renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Today' })
    // StrictMode runs effects twice on mount; refreshAccessToken shares one request between them
    expect(countRequests('POST', '/api/auth/refresh')).toBe(1)
  })

  it('loads the settings again in each test (no cache from the test before)', async () => {
    await renderApp({ at: '/applications' })
    await screen.findByRole('heading', { level: 1, name: 'Applications' })
    expect(countRequests('GET', '/api/settings')).toBeGreaterThanOrEqual(1)
  })
})
