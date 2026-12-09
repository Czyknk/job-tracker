import { useState, type FormEvent } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { FormError } from '../../../shared/ui/FormField'
import { useAuth } from '../useAuth'
import styles from './ChangePasswordForm.module.css'

/** Changing the password ends every session, so after success the user is sent to the login page. */
export function ChangePasswordForm() {
  const { changePassword } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await changePassword({ currentPassword, newPassword })
    } catch (changeError) {
      setError(problemMessage(changeError, 'Unable to change the password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <FormError message={error} />

      <label>
        Current password
        <input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          required
        />
      </label>

      <label>
        New password
        <input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
          minLength={12}
        />
      </label>

      <label>
        Confirm new password
        <input
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
          minLength={12}
        />
      </label>

      <button type="submit" className="button-primary" disabled={submitting}>
        {submitting ? 'Changing...' : 'Change password'}
      </button>
    </form>
  )
}
