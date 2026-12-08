// Runs before every test file (vitest.config.ts, setupFiles)
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { installPolyfills } from './polyfills'

installPolyfills()

afterEach(() => {
  // Without Vitest globals, Testing Library cannot register its own cleanup: unmount what a test rendered
  cleanup()
  // The demo session, theme and summary language live in localStorage; each test starts without them
  localStorage.clear()
})
