import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `--mode demo` builds the static GitHub Pages demo: the API is mocked in the browser (src/demo) and the app lives
// under the repository path. Every other mode is the real app talking to the backend.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'

  return {
    base: demo ? '/job-tracker/' : '/',
    plugins: [react()],
    server: demo ? {} : {
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})
