import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { FormError } from '../../../shared/ui/FormField'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { updateApplicationNotes } from '../applicationApi'
import type { ApplicationResponse } from '../applicationTypes'
import styles from './NotesSection.module.css'

interface NotesSectionProps {
  application: ApplicationResponse
  canWrite: boolean
  onSaved: (application: ApplicationResponse) => void
}

/**
 * Private notes. The draft starts from the saved notes; the page remounts this section (key) when the saved
 * notes change, so the draft follows them.
 */
export function NotesSection({ application, canWrite, onSaved }: NotesSectionProps) {
  const { accessToken } = useAuth()
  const [draft, setDraft] = useState(application.notes ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  async function save() {
    if (!accessToken) return
    setError('')
    setSaving(true)
    try {
      onSaved(await updateApplicationNotes(application.id, draft, accessToken))
      toast.show({ message: 'Notes saved' })
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to update notes.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="pipeline-section" aria-labelledby="application-notes-title">
      <div className="page-header">
        <div>
          <h2 id="application-notes-title">Application notes</h2>
        </div>
      </div>
      <FormError message={error} />
      {canWrite ? (
        <div className={styles.editor}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={5}
            placeholder="Private notes about this application"
          />
          <button type="button" className="button-primary" onClick={() => void save()} disabled={saving}>
            {saving ? 'Saving...' : 'Save notes'}
          </button>
        </div>
      ) : (
        <p>{application.notes || '-'}</p>
      )}
    </section>
  )
}
