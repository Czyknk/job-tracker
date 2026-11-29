import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { DEMO_CREDENTIALS, DEMO_SESSION_KEY } from '../demoMode'
import { API, DEMO_ACCESS_TOKEN, isAuthenticated, noContent, problem, unauthorized } from '../http'

// The real refresh token is an HttpOnly cookie; here a flag in localStorage plays its part, so a reload keeps the
// visitor signed in until they log out.
function hasSession(): boolean {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY) === 'active'
  } catch {
    return false
  }
}

function setSession(active: boolean): void {
  try {
    if (active) localStorage.setItem(DEMO_SESSION_KEY, 'active')
    else localStorage.removeItem(DEMO_SESSION_KEY)
  } catch {
    // Storage blocked: the visitor signs in again after a reload
  }
}

function tokenResponse(): Schemas['TokenResponse'] {
  return { accessToken: DEMO_ACCESS_TOKEN, tokenType: 'Bearer', expiresIn: 900 }
}

export const authHandlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = await request.json() as Schemas['LoginRequest']
    if (body.email?.trim().toLowerCase() !== DEMO_CREDENTIALS.email || body.password !== DEMO_CREDENTIALS.password) {
      return problem(401, 'Unauthorized', `Invalid email or password. In the demo, use ${DEMO_CREDENTIALS.email}.`)
    }
    setSession(true)
    return HttpResponse.json(tokenResponse())
  }),

  http.post(`${API}/auth/refresh`, () => {
    if (!hasSession()) return problem(401, 'Unauthorized', 'No active session')
    return HttpResponse.json(tokenResponse())
  }),

  http.get(`${API}/auth/me`, ({ request }) => {
    if (!isAuthenticated(request)) return unauthorized()
    const user: Schemas['CurrentUserResponse'] = { id: 1, email: DEMO_CREDENTIALS.email, role: 'ADMIN' }
    return HttpResponse.json(user)
  }),

  http.post(`${API}/auth/logout`, () => {
    setSession(false)
    return noContent()
  }),

  http.post(`${API}/auth/change-password`, () => problem(
    403,
    'Not available in the demo',
    'The demo account shares one password with every visitor, so it cannot be changed.',
  )),
]
