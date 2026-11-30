import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/ibm-plex-sans'
import './styles/tokens.css'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './features/auth/AuthProvider'

// The demo build answers API calls in the browser. The condition is written out (not IS_STATIC_DEMO from another
// module) so Vite replaces it with a literal and the bundler drops the import, and MSW with it, from the real app.
if (import.meta.env.MODE === 'demo') {
  const { startDemoApi } = await import('./demo/startDemoApi')
  startDemoApi()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* The demo is served under the repository path on GitHub Pages; BASE_URL is "/" otherwise */}
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
