import { HttpResponse } from 'msw'
import type { ProblemDetail } from '../shared/api/types'

/** Base of every mocked path; the app always calls `/api/...` on its own origin. */
export const API = '/api'

/** An RFC 9457 error shaped like the backend's, so the app shows the same messages. */
export function problem(status: number, title: string, detail?: string, type?: string) {
  const body: ProblemDetail = { title, status, ...(detail ? { detail } : {}), ...(type ? { type } : {}) }
  return HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } })
}

export function notFound(resource: string, id: number | string) {
  return problem(404, 'Resource not found', `${resource} with id ${id} not found`)
}

export function noContent() {
  return new HttpResponse(null, { status: 204 })
}

/** Writes and reads need the token the demo login handed out, like the real API. */
export function isAuthenticated(request: Request): boolean {
  return request.headers.get('Authorization') === `Bearer ${DEMO_ACCESS_TOKEN}`
}

export const DEMO_ACCESS_TOKEN = 'demo-access-token'

export function unauthorized() {
  return problem(401, 'Unauthorized', 'Sign in to continue')
}
