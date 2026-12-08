// Runs before every test file (vitest.config.ts, setupFiles)
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { resetDemoState } from '../demo/store'
import { resetSettingsCache } from '../shared/api/useSettings'
import { installDemoApi, resetHandlers } from './demoApi'
import { installPolyfills } from './polyfills'

installPolyfills()
// The app's /api calls are answered by the demo API (src/test/demoApi.ts); a test that stubs fetch itself wins
installDemoApi()

afterEach(() => {
  // Without Vitest globals, Testing Library cannot register its own cleanup: unmount what a test rendered
  cleanup()
  // A test may fake the clock (renderApp does); the next one starts with the real one
  vi.useRealTimers()
  // The demo session and data, the theme and summary language live in localStorage; each test starts without them
  localStorage.clear()
  // State kept in modules between tests: the demo data in memory, the settings cache, handlers a test added
  resetDemoState()
  resetSettingsCache()
  resetHandlers()
})
