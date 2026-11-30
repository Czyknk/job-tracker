import { ThemeSwitch } from '../../../shared/theme/ThemeSwitch'
import { ChangePasswordForm } from '../components/ChangePasswordForm'
import { useAuth } from '../useAuth'

export function AccountPage() {
  const { accessToken, user, canWrite, logout } = useAuth()

  return (
    <section className="content-card">
      <div className="page-header">
        <div>
          <p className="eyebrow">Account</p>
          <h1>Your account</h1>
        </div>
        <button type="button" className="button-secondary" onClick={() => void logout()}>
          Sign out
        </button>
      </div>

      <dl className="session-details">
        <div>
          <dt>Email</dt>
          <dd>{user?.email ?? '-'}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{user?.role}</dd>
        </div>
      </dl>

      <section className="account-section" aria-labelledby="appearance-title">
        <h2 id="appearance-title">Appearance</h2>
        <p className="section-hint">Saved on this device. System follows your operating system's light or dark mode.</p>
        <ThemeSwitch />
      </section>

      {/* The backend allows the password change for ADMIN only (like every other write) */}
      {canWrite && (
        <section className="account-section" aria-labelledby="change-password-title">
          <h2 id="change-password-title">Change password</h2>
          <p className="section-hint">You will be signed out on every device and asked to sign in again.</p>
          <ChangePasswordForm />
        </section>
      )}

      {accessToken && (
        <details className="token-details account-section">
          <summary>Developer</summary>
          <p className="section-hint">
            Access token for trying the API in Swagger UI. It is short-lived (15 minutes by default); reload the page
            for a fresh one.
          </p>
          <textarea
            className="token-value"
            readOnly
            value={accessToken}
            aria-label="Access token"
            onFocus={(event) => event.currentTarget.select()}
          />
        </details>
      )}
    </section>
  )
}
