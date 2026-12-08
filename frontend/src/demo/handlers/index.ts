import { http, type RequestHandler } from 'msw'
import { API, isAuthenticated, problem, unauthorized } from '../http'
import { applicationHandlers } from './applications'
import { authHandlers } from './auth'
import { companyHandlers, contactHandlers } from './companies'
import { dashboardHandlers } from './dashboard'
import { documentHandlers } from './documents'
import { historyHandlers } from './history'
import { summaryHandlers } from './summaries'

/**
 * The demo API, in the order MSW tries it: the first handler that answers wins. Used by the GitHub Pages demo and,
 * as a backend that needs no server, by the frontend tests (which put their own handlers in front of these).
 */
export const demoHandlers: readonly RequestHandler[] = [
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
