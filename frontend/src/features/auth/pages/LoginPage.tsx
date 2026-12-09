import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { DEMO_CREDENTIALS, IS_STATIC_DEMO } from '../../../demo/demoMode'
import { ApiError } from '../../../shared/api/http'
import { FormError } from '../../../shared/ui/FormField'
import { useAuth } from '../useAuth'
import styles from './LoginPage.module.css'

export function LoginPage() {
  const { user, isLoading, login, passwordChanged } = useAuth()
  const location = useLocation()
  // The demo account is filled in, so visitors only press "Sign in"
  const [email, setEmail] = useState<string>(IS_STATIC_DEMO ? DEMO_CREDENTIALS.email : '')
  const [password, setPassword] = useState<string>(IS_STATIC_DEMO ? DEMO_CREDENTIALS.password : '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!isLoading && user) {
    const destination = typeof location.state?.from === 'string'
      ? location.state.from
      : '/'
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login({ email, password })
    } catch (loginError) {
      if (loginError instanceof ApiError) {
        setError(loginError.problem.detail ?? loginError.problem.title)
      } else {
        setError('Unable to connect to the server.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="centered-page">
      <form className={styles.card} onSubmit={handleSubmit}>
        <p className={styles.brand}>Job Tracker</p>
        <h1 className={styles.title}>Sign in</h1>

        {IS_STATIC_DEMO && (
          <p className={styles.hint}>
            This is a demo with sample data that runs entirely in your browser. The demo account is filled in:
            just sign in. Your changes stay in this browser only.
          </p>
        )}

        {passwordChanged && (
          <p className={styles.success} role="status">
            Password changed successfully. Please sign in with your new password.
          </p>
        )}
        <FormError message={error} />

        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={255}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            maxLength={72}
          />
        </label>

        <button type="submit" className={`button-primary ${styles.submit}`} disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
