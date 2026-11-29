import { useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { useAuth } from '../../auth/useAuth'
import { updateApplicationNotes } from '../applicationApi'
import type { ApplicationResponse } from '../applicationTypes'

interface NotesSectionProps {
  application: ApplicationResponse
  canWrite: boolean
  onSaved: (application: ApplicationResponse) => void
  onToggleArchive: () => void
}

/**
 * Private notes. The draft starts from the saved notes; the page remounts this section (key) when the saved
 * notes change, so the draft follows them.
 */
export function NotesSection({ application, canWrite, onSaved, onToggleArchive }: NotesSectionProps) {
  const { accessToken } = useAuth()
  const [draft, setDraft] = useState(application.notes ?? '')
  const [error, setError] = useState('')

  async function save() {
    if (!accessToken) return
    setError('')
    try {
      onSaved(await updateApplicationNotes(application.id, draft, accessToken))
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to update notes.'))
    }
  }

  return (
    <section className="pipeline-section" aria-labelledby="application-notes-title">
      <div className="page-header">
        <div>
          <p className="eyebrow">Notes</p>
          <h2 id="application-notes-title">Application notes</h2>
        </div>
        {canWrite && (
          <button type="button" className="button-secondary" onClick={onToggleArchive}>
            {application.archived ? 'Unarchive' : 'Archive'}
          </button>
        )}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {canWrite ? (
        <div className="notes-editor">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={5}
            placeholder="Private notes about this application"
          />
          <button type="button" className="button-primary" onClick={() => void save()}>
            Save notes
          </button>
        </div>
      ) : (
        <p>{application.notes || '-'}</p>
      )}
    </section>
  )
}
