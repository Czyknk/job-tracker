import { useState, type Dispatch, type SetStateAction } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { DOCUMENT_TYPE_LABELS } from '../../../shared/labels'
import { useAuth } from '../../auth/useAuth'
import { attachDocument, detachDocument } from '../../documents/applicationDocumentApi'
import { downloadDocument } from '../../documents/documentApi'
import type { DocumentResponse } from '../../documents/documentTypes'
import type { ApplicationResponse } from '../applicationTypes'

interface DocumentsSectionProps {
  application: ApplicationResponse
  applicationDocuments: DocumentResponse[]
  setApplicationDocuments: Dispatch<SetStateAction<DocumentResponse[]>>
  libraryDocuments: DocumentResponse[]
  canWrite: boolean
}

/** The documents attached to the application, with download, detach and attach from the library. */
export function DocumentsSection({
  application,
  applicationDocuments,
  setApplicationDocuments,
  libraryDocuments,
  canWrite,
}: DocumentsSectionProps) {
  const { accessToken } = useAuth()
  const [selectedDocumentId, setSelectedDocumentId] = useState<number | ''>('')
  const [error, setError] = useState('')

  async function attach() {
    if (!accessToken || selectedDocumentId === '') return
    setError('')
    try {
      await attachDocument(application.id, selectedDocumentId, accessToken)
      const attached = libraryDocuments.find((document) => document.id === selectedDocumentId)
      if (attached) {
        setApplicationDocuments((current) => [...current, attached])
      }
      setSelectedDocumentId('')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to attach the document.'))
    }
  }

  async function detach(documentId: number) {
    if (!accessToken) return
    setError('')
    try {
      await detachDocument(application.id, documentId, accessToken)
      setApplicationDocuments((current) => current.filter((document) => document.id !== documentId))
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to detach the document.'))
    }
  }

  return (
    <section className="pipeline-section" aria-labelledby="documents-title">
      <div className="page-header">
        <div>
          <p className="eyebrow">Documents</p>
          <h2 id="documents-title">Attached documents</h2>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {applicationDocuments.length === 0
        ? <p>No documents are attached to this application.</p>
        : (
          <div className="application-list">
            {applicationDocuments.map((document) => (
              <article className="document-row" key={document.id}>
                <div>
                  <strong>{document.name}</strong>
                  <span>{DOCUMENT_TYPE_LABELS[document.type]}</span>
                </div>
                <div className="document-actions">
                  {document.hasFile && (
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => {
                        if (accessToken) {
                          void downloadDocument(document, accessToken)
                        }
                      }}
                    >
                      Download
                    </button>
                  )}
                  {canWrite && (
                    <button type="button" className="button-secondary" onClick={() => void detach(document.id)}>
                      Detach
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

      {canWrite && (
        <div className="attach-document">
          <label>
            Document
            <select
              value={selectedDocumentId}
              onChange={(event) => setSelectedDocumentId(event.target.value ? Number(event.target.value) : '')}
            >
              <option value="">Select document</option>
              {libraryDocuments
                .filter((document) => !document.archived)
                .filter((document) => !applicationDocuments.some((attached) => attached.id === document.id))
                .map((document) => (
                  <option key={document.id} value={document.id}>
                    {document.name} ({DOCUMENT_TYPE_LABELS[document.type]})
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            className="button-primary"
            disabled={selectedDocumentId === ''}
            onClick={() => void attach()}
          >
            Attach
          </button>
        </div>
      )}
    </section>
  )
}
