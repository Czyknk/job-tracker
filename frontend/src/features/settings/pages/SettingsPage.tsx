import { formatDate } from '../../../shared/dates'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { ThemeSwitch } from '../../../shared/theme/ThemeSwitch'
import { ChangePasswordForm } from '../../auth/components/ChangePasswordForm'
import { useAuth } from '../../auth/useAuth'
import { displayVersion } from '../appVersion'
import styles from './SettingsPage.module.css'

// The release or commit and its date, set when the app is built (frontend/Dockerfile, the release and Pages
// workflows); none in development
const VERSION = displayVersion(import.meta.env.VITE_APP_VERSION)
const VERSION_DATE = import.meta.env.VITE_APP_DATE

/** The account, the theme and the password; signing out is in the navigation (sidebar, or More on a phone). */
export function SettingsPage() {
  const { accessToken, user, canWrite } = useAuth()

  return (
    <section className="content-card">
      <PageHeader title="Settings" />

      <section className={styles.section} aria-labelledby="account-title">
        <h2 id="account-title">Account</h2>
        <dl className={styles.details}>
          <div>
            <dt>Email</dt>
            <dd>{user?.email ?? '-'}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{user?.role}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="appearance-title">
        <h2 id="appearance-title">Appearance</h2>
        <p className="section-hint">Saved on this device. System follows your operating system's light or dark mode.</p>
        <ThemeSwitch />
      </section>

      {/* The backend allows the password change for ADMIN only (like every other write) */}
      {canWrite && (
        <section className={styles.section} aria-labelledby="change-password-title">
          <h2 id="change-password-title">Change password</h2>
          <p className="section-hint">You will be signed out on every device and asked to sign in again.</p>
          <ChangePasswordForm />
        </section>
      )}

      <section className={styles.section} aria-labelledby="about-title">
        <h2 id="about-title">About</h2>
        <dl className={styles.details}>
          <div>
            <dt>Version</dt>
            <dd>{VERSION ?? 'Development build'}</dd>
          </div>
          <div>
            <dt>Released</dt>
            <dd>{VERSION_DATE ? formatDate(VERSION_DATE) : '-'}</dd>
          </div>
        </dl>
      </section>

      {accessToken && (
        <details className={`${styles.section} ${styles.token}`}>
          <summary>Developer</summary>
          <p className="section-hint">
            Access token for trying the API in Swagger UI. It is short-lived (15 minutes by default); reload the page
            for a fresh one.
          </p>
          <textarea
            className={styles.tokenValue}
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
