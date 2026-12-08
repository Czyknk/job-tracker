import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useEffect } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { expect, vi } from 'vitest'
import App from '../App'
import { DEMO_SESSION_KEY } from '../demo/demoMode'
import { AuthProvider } from '../features/auth/AuthProvider'

/** "Now" in the tests of the whole app: 1 December 2026, 15:00 in Warsaw. The demo seed is dated from it. */
export const NOW = new Date(2026, 11, 1, 15)

interface RenderAppOptions {
  /** Where the app opens, with the query string, e.g. "/applications?view=all". */
  at?: string
  /**
   * Signed in already, as after a reload with a live session: the demo keeps its session flag in localStorage.
   * Without it the app sends the user to the login page.
   */
  signedIn?: boolean
}

/** Reports the router's address after each navigation, for the test to read; MemoryRouter has no address bar. */
function LocationProbe({ onChange }: { onChange: (url: string) => void }) {
  const { pathname, search } = useLocation()
  useEffect(() => onChange(pathname + search), [onChange, pathname, search])
  return null
}

/**
 * The whole app as main.tsx renders it (StrictMode, router, AuthProvider, App), with the demo API from setup.ts as
 * its backend and the clock at NOW. Only Date is faked: timers stay real, so React, user-event and the API mock run
 * as usual (setup.ts restores the real clock after each test). Resolves once the session is restored, so the test
 * starts on a settled page: the one asked for, or the login page.
 */
export async function renderApp({ at = '/', signedIn = true }: RenderAppOptions = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  if (signedIn) localStorage.setItem(DEMO_SESSION_KEY, 'active')

  const user = userEvent.setup()
  let currentUrl = at
  const onLocationChange = (url: string) => {
    currentUrl = url
  }
  const result = render(
    <StrictMode>
      <MemoryRouter initialEntries={[at]}>
        <AuthProvider>
          <App />
        </AuthProvider>
        <LocationProbe onChange={onLocationChange} />
      </MemoryRouter>
    </StrictMode>,
  )
  // ProtectedRoute shows "Restoring session..." while AuthProvider asks /auth/refresh and /auth/me; then, for one
  // render, nothing while <Navigate> redirects to the login page. Settled means a page with its heading.
  await waitFor(() => {
    expect(screen.queryByText('Restoring session...')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 }).length).toBeGreaterThan(0)
  })
  /** The address the app shows now: path and query string, e.g. "/applications?view=closed". */
  const url = () => currentUrl
  return { user, url, ...result }
}
