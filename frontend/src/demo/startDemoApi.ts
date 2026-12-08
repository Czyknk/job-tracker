import { getResponse, type RequestHandler } from 'msw'
import { demoHandlers } from './handlers'
import { API } from './http'

/**
 * Answers the app's `/api` calls in the browser with the demo handlers. Installed before the first render: the app
 * asks `/api/auth/refresh` right away.
 *
 * MSW resolves the requests, but through `window.fetch` rather than a service worker. Every API call of the app
 * goes through fetch, and this way the demo also works where service workers are missing or blocked (e.g. Firefox
 * private windows), with no worker script to deploy.
 */
export function startDemoApi(): void {
  answerApiCalls(() => demoHandlers)
}

/**
 * Replaces `window.fetch` so that same-origin `/api` calls are answered by the handlers `getHandlers` returns at the
 * time of each call; everything else goes to the network. Relative URLs ("/api/...", what the app sends) are read
 * against the page address. The tests use it too, with handlers they can change between tests.
 */
export function answerApiCalls(getHandlers: () => readonly RequestHandler[]): void {
  const networkFetch = window.fetch.bind(window)

  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${API}/`)) {
      return networkFetch(input, init)
    }
    // A Request keeps its own method, headers and body; a string becomes an absolute URL, which Node needs too
    const request = input instanceof Request ? new Request(input, init) : new Request(url, init)
    const response = await getResponse([...getHandlers()], request)
    return response ?? networkFetch(input, init)
  }
}
