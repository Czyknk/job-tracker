import { useEffect, useState } from 'react'
import { problemMessage } from '../../../shared/api/http'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../../shared/labels'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useToast } from '../../../shared/ui/useToast'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import { DocumentLibraryItem } from '../components/DocumentLibraryItem'
import rows from '../components/DocumentRow.module.css'
import { DocumentUploadForm } from '../components/DocumentUploadForm'
import {
  deleteDocument,
  downloadDocument,
  listDocuments,
  updateDocument,
  uploadDocument,
} from '../documentApi'
import { newestFirst } from '../documentChoice'
import type { DocumentResponse, DocumentType } from '../documentTypes'
import styles from './DocumentsPage.module.css'

export function DocumentsPage() {
  const { accessToken, canWrite } = useAuth()
  const confirm = useConfirm()
  const toast = useToast()
  const [documents, setDocuments] = useState<DocumentResponse[]>([])
  const [type, setType] = useState<DocumentType | ''>('')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  // loadError: the list could not be loaded; uploadError: the upload form failed
  const [loadError, setLoadError] = useState('')
  const [uploadError, setUploadError] = useState('')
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

  /** Puts a changed document in the list, or takes it out when the filters no longer show it. */
  function applyUpdate(updated: DocumentResponse) {
    const visible = (includeArchived || !updated.archived) && (!type || updated.type === type)
    setDocuments((current) => {
      const rest = current.filter((item) => item.id !== updated.id)
      if (!visible) return rest
      return current.some((item) => item.id === updated.id)
        ? current.map((item) => (item.id === updated.id ? updated : item))
        : [...rest, updated].sort(newestFirst)
    })
  }

  async function handleUpload(file: globalThis.File, name: string, documentType: DocumentType) {
    if (!accessToken) return
    setSubmitting(true)
    setUploadError('')

    try {
      const uploaded = await uploadDocument(file, name, documentType, accessToken)
      setShowUpload(false)
      toast.show({ message: `Uploaded "${uploaded.name}"` })
      reload()
    } catch (requestError) {
      setUploadError(problemMessage(requestError, 'Unable to upload the document.'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleDownload(document: DocumentResponse) {
    if (!accessToken) return
    downloadDocument(document, accessToken).catch(() => {
      toast.show({ message: `Unable to download "${document.name}".` })
    })
  }

  async function handleSave(document: DocumentResponse, name: string, documentType: DocumentType) {
    if (!accessToken) return
    const request = { name, type: documentType, archived: document.archived }
    const updated = await updateDocument(document.id, request, accessToken)
    applyUpdate(updated)
    toast.show({
      message: updated.type !== document.type
        ? `Changed the type of "${updated.name}" to ${DOCUMENT_TYPE_LABELS[updated.type]}`
        : `Renamed to "${updated.name}"`,
    })
  }

  async function handleArchive(document: DocumentResponse, archived: boolean, offerUndo = true) {
    if (!accessToken) return
    try {
      const updated = await updateDocument(document.id, {
        name: document.name,
        type: document.type,
        archived,
      }, accessToken)
      applyUpdate(updated)
      if (!offerUndo) return
      toast.show(archived
        ? {
            message: `Archived "${updated.name}"; it is no longer offered for new applications`,
            action: { label: 'Undo', onAction: () => void handleArchive(updated, false, false) },
          }
        : { message: `Restored "${updated.name}"` })
    } catch (requestError) {
      toast.show({ message: problemMessage(requestError, 'Unable to update the document.') })
    }
  }

  async function handleDelete(document: DocumentResponse) {
    if (!accessToken) return
    const confirmed = await confirm({
      title: `Delete "${document.name}"?`,
      message: 'The document and its file are deleted. This cannot be undone.',
      confirmLabel: 'Delete document',
      danger: true,
    })
    if (!confirmed) return

    try {
      await deleteDocument(document.id, accessToken)
      setDocuments((current) => current.filter((item) => item.id !== document.id))
      toast.show({ message: `Deleted "${document.name}"` })
    } catch (requestError) {
      toast.show({ message: problemMessage(requestError, 'Unable to delete the document.') })
    }
  }

  return (
    <section className="content-card">
      <PageHeader
        title="Documents"
        description="CVs and cover letters, ready to attach to applications."
        actions={canWrite && (
          <button
            type="button"
            className={showUpload ? 'button-secondary' : 'button-primary'}
            aria-expanded={showUpload}
            onClick={() => setShowUpload((current) => !current)}
          >
            {showUpload ? 'Close upload' : 'Upload document'}
          </button>
        )}
      />

      {showUpload && canWrite && (
        <DocumentUploadForm
          submitting={submitting}
          error={uploadError}
          onSubmit={handleUpload}
          onCancel={() => setShowUpload(false)}
        />
      )}

      <div className={styles.filters}>
        <label className={styles.typeFilter}>
          Type
          <select value={type} onChange={(event) => setType(event.target.value as DocumentType | '')}>
            <option value="">All types</option>
            {optionsOf(DOCUMENT_TYPE_LABELS).map((item) => (
              <option key={item} value={item}>{DOCUMENT_TYPE_LABELS[item]}</option>
            ))}
          </select>
        </label>

        <label className={styles.archivedFilter}>
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(event) => setIncludeArchived(event.target.checked)}
          />
          Include archived
        </label>
      </div>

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
        <div className={rows.list}>
          {documents.map((document) => (
            <DocumentLibraryItem
              key={document.id}
              document={document}
              canWrite={canWrite}
              onDownload={handleDownload}
              onSave={handleSave}
              onArchive={(item, archived) => void handleArchive(item, archived)}
              onDelete={(item) => void handleDelete(item)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
