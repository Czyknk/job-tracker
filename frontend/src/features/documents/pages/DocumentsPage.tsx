import { useEffect, useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import { useAuth } from '../../auth/useAuth'
import {
  deleteDocument,
  downloadDocument,
  listDocuments,
  updateDocument,
  uploadDocument,
} from '../documentApi'
import type { DocumentResponse, DocumentType } from '../documentTypes'
import { DocumentUploadForm } from '../components/DocumentUploadForm'

export function DocumentsPage() {
  const { accessToken, canWrite } = useAuth()
  const [documents, setDocuments] = useState<DocumentResponse[]>([])
  const [type, setType] = useState<DocumentType | ''>('')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  // loadError: the list could not be loaded; error: an upload, archive or delete failed
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken) return

    let active = true
    listDocuments(accessToken, type || undefined, includeArchived)
      .then((result) => {
        if (!active) return
        setDocuments(result)
        setLoadError('')
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setLoadError(problemMessage(requestError, 'Unable to load documents.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accessToken, includeArchived, reloadKey, type])

  function reload() {
    setLoadError('')
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  async function handleUpload(
    file: globalThis.File,
    name: string,
    documentType: DocumentType,
    uploadDate: string,
  ) {
    if (!accessToken) return
    setSubmitting(true)
    setError('')

    try {
      await uploadDocument(file, name, documentType, uploadDate, accessToken)
      setShowUpload(false)
      reload()
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to upload the document.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleArchive(document: DocumentResponse) {
    if (!accessToken) return
    setError('')

    try {
      const updated = await updateDocument(document.id, {
        name: document.name,
        type: document.type,
        archived: !document.archived,
      }, accessToken)
      setDocuments((current) => includeArchived
        ? current.map((item) => item.id === updated.id ? updated : item)
        : current.filter((item) => item.id !== updated.id),
      )
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to update the document.'))
    }
  }

  async function handleDelete(document: DocumentResponse) {
    if (!accessToken) return
    if (!window.confirm(`Delete "${document.name}"?`)) return
    setError('')

    try {
      await deleteDocument(document.id, accessToken)
      setDocuments((current) => current.filter((item) => item.id !== document.id))
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to delete the document.'))
    }
  }

  return (
    <section className="content-card">
      <div className="page-header">
        <div>
          <p className="eyebrow">Documents</p>
          <h1>Document library</h1>
        </div>
        {canWrite && (
          <button
            type="button"
            className="button-primary"
            onClick={() => setShowUpload((current) => !current)}
          >
            {showUpload ? 'Close upload' : 'Upload document'}
          </button>
        )}
      </div>

      {showUpload && canWrite && (
        <DocumentUploadForm
          submitting={submitting}
          error={error}
          onSubmit={handleUpload}
          onCancel={() => setShowUpload(false)}
        />
      )}

      <div className="application-filters document-filters">
        <label>
          Type
          <select
            value={type}
            onChange={(event) => setType(event.target.value as DocumentType | '')}
          >
            <option value="">All types</option>
            {optionsOf(DOCUMENT_TYPE_LABELS).map((item) => (
              <option key={item} value={item}>{DOCUMENT_TYPE_LABELS[item]}</option>
            ))}
          </select>
        </label>

        <label className="archive-filter">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(event) => setIncludeArchived(event.target.checked)}
          />
          Include archived
        </label>
      </div>

      {error && !showUpload && <p className="form-error" role="alert">{error}</p>}

      {loading ? (
        <LoadingState label="Loading documents" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={reload} />
      ) : documents.length === 0 ? (
        type || includeArchived ? (
          <EmptyState
            title="No documents match these filters"
            action={(
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setType('')
                  setIncludeArchived(false)
                }}
              >
                Clear filters
              </button>
            )}
          />
        ) : (
          <EmptyState
            title="No documents yet"
            message="Upload your CV and cover letters once, then attach them to applications."
            action={canWrite && !showUpload && (
              <button type="button" className="button-primary" onClick={() => setShowUpload(true)}>
                Upload document
              </button>
            )}
          />
        )
      ) : (
        <div className="application-list">
          {documents.map((document) => (
            <article className="document-row" key={document.id}>
              <div>
                <strong>{document.name}</strong>
                <span>{DOCUMENT_TYPE_LABELS[document.type]}{document.archived ? ' · Archived' : ''}</span>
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
                  <>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => void handleArchive(document)}
                    >
                      {document.archived ? 'Restore' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      className="button-danger"
                      onClick={() => void handleDelete(document)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
