import { getResponse, http } from 'msw'
import { applicationHandlers } from './handlers/applications'
import { authHandlers } from './handlers/auth'
import { companyHandlers, contactHandlers } from './handlers/companies'
import { dashboardHandlers } from './handlers/dashboard'
import { documentHandlers } from './handlers/documents'
import { historyHandlers } from './handlers/history'
import { summaryHandlers } from './handlers/summaries'
import { API, isAuthenticated, problem, unauthorized } from './http'

const handlers = [
  ...authHandlers,
  // Every other endpoint needs the token from the demo login, like the real API; returning nothing passes the
  // request on to the handlers below
  http.all(`${API}/*`, ({ request }) => (isAuthenticated(request) ? undefined : unauthorized())),
  ...dashboardHandlers,
  ...applicationHandlers,
  ...historyHandlers,
  ...documentHandlers,
  ...summaryHandlers,
  ...companyHandlers,
  ...contactHandlers,
  // Anything not mocked answers like a missing feature, instead of reaching GitHub Pages (which has no API)
  http.all(`${API}/*`, ({ request }) => problem(
    501,
    'Not available in the demo',
    `${request.method} ${new URL(request.url).pathname} is not part of the demo.`,
  )),
]

/**
 * Answers the app's `/api` calls in the browser with the demo handlers. Installed before the first render: the app
 * asks `/api/auth/refresh` right away.
 *
 * MSW resolves the requests, but through `window.fetch` rather than a service worker. Every API call of the app
 * goes through fetch, and this way the demo also works where service workers are missing or blocked (e.g. Firefox
 * private windows), with no worker script to deploy.
 */
export function startDemoApi(): void {
  const networkFetch = window.fetch.bind(window)

  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${API}/`)) {
      return networkFetch(input, init)
    }
    const response = await getResponse(handlers, new Request(input, init))
    return response ?? networkFetch(input, init)
  }
}
