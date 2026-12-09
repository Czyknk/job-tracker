import type { ProblemDetail } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetail

  constructor(problem: ProblemDetail) {
    super(problem.detail ?? problem.title)
    this.name = 'ApiError'
    this.status = problem.status
    this.problem = problem
  }
}

/**
 * Renews the session when an authenticated request gets 401 (the access token expired).
 * Registered by AuthProvider, so this module does not depend on React state.
 */
export interface SessionHandler {
  /** Returns a valid access token, or null when the session cannot be renewed (the user is logged out). */
  renew: (expiredToken: string) => Promise<string | null>
}

let sessionHandler: SessionHandler | null = null

export function setSessionHandler(handler: SessionHandler | null): void {
  sessionHandler = handler
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  const response = await send(path, init, accessToken)

  // An expired access token: renew the session once and repeat the request with the new token
  if (response.status === 401 && accessToken && sessionHandler) {
    const renewedToken = await sessionHandler.renew(accessToken)
    if (renewedToken) {
      return readResponse<T>(await send(path, init, renewedToken))
    }
  }

  return readResponse<T>(response)
}

function send(path: string, init: RequestInit, accessToken?: string): Promise<Response> {
  const headers = new Headers(init.headers)

  if (
    init.body !== undefined
    && !(init.body instanceof FormData)
    && !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  return fetch(`/api${path}`, {
    ...init,
    credentials: 'include',
    headers,
  })
}

/** The detail of an error whose body is no problem JSON: then it did not come from the API but e.g. from a proxy. */
function detailWithoutProblem(response: Response): string {
  // What a reverse proxy (Vite in development, the one in front of the app) answers while the API is down or slow
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    return 'The server is not responding. Try again in a moment.'
  }
  // HTTP/2 has no status text, and an empty detail would show as no message at all
  return response.statusText || `The server answered with status ${response.status}.`
}

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let problem: ProblemDetail

    try {
      problem = await response.json() as ProblemDetail
    } catch {
      problem = {
        title: 'Request failed',
        status: response.status,
        detail: detailWithoutProblem(response),
      }
    }

    throw new ApiError(problem)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return await response.json() as T
}

/**
 * A message for the user: the API's problem detail (or title), or the fallback for network and other errors. For a
 * validation problem it is the messages of its fields ("position: must not be blank; ..."), as the detail ("Request
 * validation failed") does not say what is wrong; forms that show the messages at their fields use fieldErrors.
 */
export function problemMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback
  const fields = Object.entries(error.problem.errors ?? {})
  if (fields.length > 0) return fields.map(([field, message]) => `${field}: ${message}`).join('; ')
  return error.problem.detail ?? error.problem.title
}

/**
 * The messages of single fields in a validation problem (400 with `errors`: field → message, as the backend's
 * GlobalExceptionHandler sends them); empty for any other error. Keys are the request's field names, e.g. "name".
 */
export function fieldErrors(error: unknown): Record<string, string> {
  return error instanceof ApiError && error.problem.errors ? { ...error.problem.errors } : {}
}

/** The request failed because the resource does not exist (404). */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** ProblemDetail type the backend uses for an outdated version (optimistic locking). */
const STALE_VERSION_TYPE = 'urn:job-tracker:problem:stale-version'

/** The save was rejected because someone changed the resource since it was read; reloading helps. */
export function isStaleVersion(error: unknown): boolean {
  return error instanceof ApiError && error.problem.type === STALE_VERSION_TYPE
}

/** ProblemDetail type of a server without an AI provider: AI features are off there, it is not a failure. */
const AI_UNAVAILABLE_TYPE = 'urn:job-tracker:problem:ai-unavailable'

/** AI is not set up on this server (no API key), so retrying does not help. */
export function isAiUnavailable(error: unknown): boolean {
  return error instanceof ApiError && error.problem.type === AI_UNAVAILABLE_TYPE
}
