import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../useAuth'

export function ProtectedRoute() {
  const { user, isLoading, passwordChanged } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <main className="centered-page"><p>Restoring session...</p></main>
  }

  if (!user) {
    // Keep the query string too, so filters in the URL survive the login
    const destination = passwordChanged ? '/' : location.pathname + location.search
    return <Navigate to="/login" replace state={{ from: destination }} />
  }

  return <Outlet />
}
