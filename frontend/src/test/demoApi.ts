import { http, type RequestHandler } from 'msw'
import { demoHandlers } from '../demo/handlers'
import { API } from '../demo/http'
import { answerApiCalls } from '../demo/startDemoApi'

/*
 * The demo API as the backend of the tests: the app's own fetch calls are answered in the page by the demo handlers
 * (src/demo), the same way the GitHub Pages demo works. A test can put its own handlers in front for one test, to
 * answer with an error the demo never gives (503 without AI, 400 with field errors) or to count requests.
 */

interface SentRequest {
  method: string
  path: string
}

const sent: SentRequest[] = []
let overrides: readonly RequestHandler[] = []

// Notes every API request and answers none, so the request goes on to the handlers after it
const recorder = http.all(`${API}/*`, ({ request }) => {
  sent.push({ method: request.method, path: new URL(request.url).pathname })
})

/** Installs the demo API in place of window.fetch; setup.ts does it once for every test file. */
export function installDemoApi(): void {
  answerApiCalls(() => [recorder, ...overrides, ...demoHandlers])
}

/**
 * Answers with these handlers first, until the test ends: before the token check of the demo, so an override also
 * applies to an endpoint that needs a login. A later call goes in front of an earlier one.
 */
export function overrideHandlers(...handlers: RequestHandler[]): void {
  overrides = [...handlers, ...overrides]
}

/** Back to the plain demo API, with no requests noted; setup.ts calls it after each test. */
export function resetHandlers(): void {
  overrides = []
  sent.length = 0
}

/** How many requests the test sent with this method to this path, e.g. countRequests('POST', '/api/auth/refresh'). */
export function countRequests(method: string, path: string): number {
  return sent.filter((request) => request.method === method.toUpperCase() && request.path === path).length
}
