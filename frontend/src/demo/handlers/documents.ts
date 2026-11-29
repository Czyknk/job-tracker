import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { DOCUMENT_TYPE_LABELS, optionsOf } from '../../shared/labels'
import { API, noContent, notFound, problem } from '../http'
import { localDate } from '../rules'
import { db, DemoStorageFullError, nextId, now, save, type DemoDocument } from '../store'
import { derived, toListItem, touch } from '../views'
import { findApplication } from './applications'

/*
 * The document library, files included: an upload is kept in the browser as a data URL, so files are limited to a
 * size that fits the browser's storage next to the rest of the demo data.
 */

type DocumentType = Schemas['DocumentResponse']['type']

const MAX_FILE_BYTES = 1024 * 1024
const TYPE_ORDER = optionsOf(DOCUMENT_TYPE_LABELS)

function findDocument(id: number) {
  return db().documents.find((document) => document.id === id)
}

function applicationsUsing(documentId: number) {
  return db().applications.filter((application) => application.documentIds.includes(documentId))
}

/** With the usage the backend adds: how many applications use it and when one of them was last sent. */
export function toDocumentResponse(document: DemoDocument): Schemas['DocumentResponse'] {
  const using = applicationsUsing(document.id)
  const sentDates = using.map((application) => derived(application).dateApplied).filter((date) => date !== null)
  return {
    id: document.id,
    type: document.type,
    name: document.name,
    uploadDate: document.uploadDate,
    archived: document.archived,
    hasFile: document.dataUrl !== null,
    contentType: document.contentType,
    fileSize: document.fileSize,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    applicationCount: using.length,
    lastSentOn: sentDates.sort().at(-1) ?? null,
  }
}

function newestFirst(a: DemoDocument, b: DemoDocument) {
  return b.uploadDate.localeCompare(a.uploadDate) || b.id - a.id
}

/** Saves after an upload; a full browser storage is answered like a too large request. */
function saveOrStorageFull(): Response | null {
  try {
    save()
    return null
  } catch (error) {
    if (!(error instanceof DemoStorageFullError)) throw error
    return problem(413, 'Storage full',
      'The demo keeps files in your browser, and its storage is full. Delete a document or reset the demo data.')
  }
}

async function toDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }
  return `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

function fromDataUrl(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function newDocument(type: DocumentType, name: string, uploadDate: string | null): DemoDocument {
  const created = now()
  return {
    id: nextId(), type, name, uploadDate: uploadDate || localDate(created), archived: false,
    contentType: null, fileSize: null, dataUrl: null, createdAt: created, updatedAt: created,
  }
}

export const documentHandlers = [
  http.get(`${API}/documents`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const type = params.get('type')
    const includeArchived = params.get('includeArchived') === 'true'
    const documents = db().documents
      .filter((document) => (!type || document.type === type) && (includeArchived || !document.archived))
      .sort(newestFirst)
    return HttpResponse.json(documents.map(toDocumentResponse))
  }),

  http.post(`${API}/documents`, async ({ request }) => {
    const body = await request.json() as Schemas['DocumentRequest']
    if (!body.name?.trim()) return problem(400, 'Validation failed', 'name: must not be blank')
    const document = newDocument(body.type, body.name.trim(), body.uploadDate ?? null)
    db().documents.push(document)
    save()
    return HttpResponse.json(toDocumentResponse(document), { status: 201 })
  }),

  http.post(`${API}/documents/upload`, async ({ request }) => {
    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File) || file.size === 0) return problem(400, 'Bad request', 'File must not be empty')
    if (file.size > MAX_FILE_BYTES) {
      return problem(413, 'File too large',
        'The demo keeps files in your browser, so they are limited to 1 MB. The real app stores them in S3.')
    }
    const name = (form.get('name') as string | null)?.trim() || file.name
    const document = newDocument(form.get('type') as DocumentType, name, form.get('uploadDate') as string | null)
    document.contentType = file.type || 'application/octet-stream'
    document.fileSize = file.size
    document.dataUrl = await toDataUrl(file)
    db().documents.push(document)
    const full = saveOrStorageFull()
    if (full) {
      db().documents = db().documents.filter((item) => item.id !== document.id)
      return full
    }
    return HttpResponse.json(toDocumentResponse(document), { status: 201 })
  }),

  http.get(`${API}/documents/:id`, ({ params }) => {
    const document = findDocument(Number(params.id))
    return document ? HttpResponse.json(toDocumentResponse(document)) : notFound('Document', params.id as string)
  }),

  http.get(`${API}/documents/:id/file`, ({ params }) => {
    const document = findDocument(Number(params.id))
    if (!document?.dataUrl) return notFound('File for document', params.id as string)
    const bytes = fromDataUrl(document.dataUrl)
    return new HttpResponse(bytes, {
      headers: {
        'Content-Type': document.contentType ?? 'application/octet-stream',
        'Content-Length': String(bytes.length),
      },
    })
  }),

  http.get(`${API}/documents/:id/applications`, ({ params }) => {
    const id = Number(params.id)
    if (!findDocument(id)) return notFound('Document', id)
    const items: Schemas['DocumentApplicationItem'][] = applicationsUsing(id).map((application) => {
      const item = toListItem(application)
      return {
        id: item.id, position: item.position, companyName: item.companyName,
        currentStatus: item.currentStatus, archived: item.archived, dateApplied: item.dateApplied,
      }
    })
    // Sent ones first (latest first), then the ones not sent yet
    items.sort((a, b) => {
      if (a.dateApplied !== b.dateApplied) {
        if (a.dateApplied === null) return 1
        if (b.dateApplied === null) return -1
        return b.dateApplied.localeCompare(a.dateApplied)
      }
      return b.id - a.id
    })
    return HttpResponse.json(items)
  }),

  http.put(`${API}/documents/:id`, async ({ params, request }) => {
    const document = findDocument(Number(params.id))
    if (!document) return notFound('Document', params.id as string)
    const body = await request.json() as Schemas['UpdateDocumentRequest']
    if (!body.name?.trim()) return problem(400, 'Validation failed', 'name: must not be blank')
    Object.assign(document, { name: body.name.trim(), type: body.type, archived: body.archived, updatedAt: now() })
    save()
    return HttpResponse.json(toDocumentResponse(document))
  }),

  // A document that was sent keeps the record of what went where, so it can only be archived
  http.delete(`${API}/documents/:id`, ({ params }) => {
    const id = Number(params.id)
    if (!findDocument(id)) return notFound('Document', id)
    const usages = applicationsUsing(id).length
    if (usages > 0) {
      return problem(409, 'Conflict',
        `Document is attached to ${usages} application(s); archive it instead of deleting`)
    }
    db().documents = db().documents.filter((document) => document.id !== id)
    save()
    return noContent()
  }),

  // Documents of one application: CVs first, then by name
  http.get(`${API}/applications/:id/documents`, ({ params }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const documents = db().documents
      .filter((document) => application.documentIds.includes(document.id))
      .sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name))
    return HttpResponse.json(documents.map(toDocumentResponse))
  }),

  http.put(`${API}/applications/:applicationId/documents/:documentId`, ({ params }) => {
    const application = findApplication(Number(params.applicationId))
    if (!application) return notFound('JobApplication', params.applicationId as string)
    const document = findDocument(Number(params.documentId))
    if (!document) return notFound('Document', params.documentId as string)
    if (application.documentIds.includes(document.id)) return noContent()
    if (document.archived) return problem(409, 'Conflict', `Document ${document.id} is archived and cannot be attached`)
    application.documentIds.push(document.id)
    touch(application)
    save()
    return noContent()
  }),

  http.delete(`${API}/applications/:applicationId/documents/:documentId`, ({ params }) => {
    const application = findApplication(Number(params.applicationId))
    if (!application) return notFound('JobApplication', params.applicationId as string)
    const documentId = Number(params.documentId)
    if (application.documentIds.includes(documentId)) {
      application.documentIds = application.documentIds.filter((id) => id !== documentId)
      touch(application)
      save()
    }
    return noContent()
  }),
]
