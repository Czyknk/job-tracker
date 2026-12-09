import { useId, useState, type Dispatch, type SetStateAction } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import type { MenuAction } from '../../../shared/ui/ActionMenu'
import { FormError } from '../../../shared/ui/FormField'
import { useToast } from '../../../shared/ui/useToast'
import { useAuth } from '../../auth/useAuth'
import { attachDocument, detachDocument } from '../../documents/applicationDocumentApi'
import { DocumentRow } from '../../documents/components/DocumentRow'
import rows from '../../documents/components/DocumentRow.module.css'
import { downloadDocument } from '../../documents/documentApi'
import { newestFirst } from '../../documents/documentChoice'
import type { DocumentResponse } from '../../documents/documentTypes'
import type { ApplicationResponse } from '../applicationTypes'
import styles from './DocumentsSection.module.css'

interface DocumentsSectionProps {
  application: ApplicationResponse
  applicationDocuments: DocumentResponse[]
  setApplicationDocuments: Dispatch<SetStateAction<DocumentResponse[]>>
  libraryDocuments: DocumentResponse[]
  canWrite: boolean
}

/** The documents sent with the application, with Download and Detach in "⋯", and attaching from the library. */
export function DocumentsSection({
  application,
  applicationDocuments,
  setApplicationDocuments,
  libraryDocuments,
  canWrite,
}: DocumentsSectionProps) {
  const { accessToken } = useAuth()
  const toast = useToast()
  const selectId = useId()
  const [selectedDocumentId, setSelectedDocumentId] = useState<number | ''>('')
  const [attaching, setAttaching] = useState(false)
  const [error, setError] = useState('')

  // Active library documents not attached yet, by type (CVs first), newest first
  const attachable = libraryDocuments
    .filter((document) => !document.archived)
    .filter((document) => !applicationDocuments.some((attached) => attached.id === document.id))
    .sort(newestFirst)

  async function attach(document: DocumentResponse, announce = true) {
    if (!accessToken) return
    setAttaching(true)
    setError('')
    try {
      await attachDocument(application.id, document.id, accessToken)
      setApplicationDocuments((current) => [...current.filter((item) => item.id !== document.id), document])
      setSelectedDocumentId('')
      if (announce) toast.show({ message: `Attached "${document.name}"` })
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to attach the document.'))
    } finally {
      setAttaching(false)
    }
  }

  async function detach(document: DocumentResponse) {
    if (!accessToken) return
    setError('')
    try {
      await detachDocument(application.id, document.id, accessToken)
      setApplicationDocuments((current) => current.filter((item) => item.id !== document.id))
      toast.show({
        message: `Detached "${document.name}"`,
        action: { label: 'Undo', onAction: () => void attach(document, false) },
      })
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to detach the document.'))
    }
  }

  function actionsFor(document: DocumentResponse): MenuAction[] {
    const actions: MenuAction[] = []
    if (document.hasFile) {
      actions.push({
        label: 'Download',
        onSelect: () => {
          if (!accessToken) return
          downloadDocument(document, accessToken).catch(() => {
            toast.show({ message: `Unable to download "${document.name}".` })
          })
        },
      })
    }
    if (canWrite) actions.push({ label: 'Detach', onSelect: () => void detach(document) })
    return actions
  }

  const selected = attachable.find((document) => document.id === selectedDocumentId)

  return (
    <section className="pipeline-section" aria-labelledby="documents-title">
      <div className="page-header">
        <div>
          <h2 id="documents-title">Attached documents</h2>
        </div>
      </div>

      <FormError message={error} />

      {applicationDocuments.length === 0 ? (
        <p className={styles.empty}>No documents are attached to this application.</p>
      ) : (
        <div className={rows.list}>
          {applicationDocuments.map((document) => (
            <DocumentRow key={document.id} document={document} actions={actionsFor(document)} />
          ))}
        </div>
      )}

      {canWrite && (
        <div className={styles.attach}>
          <label htmlFor={selectId}>Attach from the library</label>
          <select
            id={selectId}
            value={selectedDocumentId}
            onChange={(event) => setSelectedDocumentId(event.target.value ? Number(event.target.value) : '')}
            disabled={attachable.length === 0}
          >
            <option value="">
              {attachable.length === 0 ? 'Every active document is attached' : 'Select a document'}
            </option>
            {optionsOf(DOCUMENT_TYPE_LABELS).map((type) => {
              const ofType = attachable.filter((document) => document.type === type)
              if (ofType.length === 0) return null
              return (
                <optgroup key={type} label={DOCUMENT_TYPE_LABELS[type]}>
                  {ofType.map((document) => (
                    <option key={document.id} value={document.id}>{document.name}</option>
                  ))}
                </optgroup>
              )
            })}
          </select>
          <button
            type="button"
            className="button-primary"
            disabled={!selected || attaching}
            onClick={() => {
              if (selected) void attach(selected)
            }}
          >
            {attaching ? 'Attaching...' : 'Attach'}
          </button>
        </div>
      )}
    </section>
  )
}
