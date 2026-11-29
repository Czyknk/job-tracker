// Kept free of MSW imports: the app reads these flags in every build, and outside demo mode the minifier drops
// whatever they guard.

/** The static GitHub Pages demo (`vite --mode demo`): the API is mocked in the browser. */
export const IS_STATIC_DEMO = import.meta.env.MODE === 'demo'

export const DEMO_CREDENTIALS = {
  email: 'demo@example.com',
  password: 'demo-password',
} as const

/** Every localStorage key of the demo starts with this, so a reset finds them all. */
export const DEMO_STORAGE_PREFIX = 'job-tracker-demo:'

export const DEMO_SESSION_KEY = `${DEMO_STORAGE_PREFIX}session`

/** Drops the visitor's changes (the session stays) and reloads, so the seed data is loaded again. */
export function resetDemoData(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(DEMO_STORAGE_PREFIX) && key !== DEMO_SESSION_KEY) localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: the data lives in memory only, and the reload resets it anyway
  }
  window.location.reload()
}
