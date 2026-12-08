import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// The app shows dates in the browser's local time (src/shared/dates.ts), so tests run in one fixed zone, the app's
// default (app.timezone of the backend), whatever the machine or CI uses. Set before the test workers start.
process.env.TZ = 'Europe/Warsaw'

// The app's own Vite configuration (plugins, modes) plus the test settings; vite.config.ts stays as it is
export default defineConfig((configEnv) => mergeConfig(viteConfig(configEnv), {
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    // Spies and stubs from vi.spyOn / vi.stubGlobal end with each test
    restoreMocks: true,
    unstubGlobals: true,
  },
}))
