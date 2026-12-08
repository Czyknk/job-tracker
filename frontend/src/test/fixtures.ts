import type { DocumentResponse } from '../features/documents/documentTypes'

/** A document as the API returns it: an active CV with a PDF, never used; each test changes what it is about. */
export function aDocument(change: Partial<DocumentResponse> = {}): DocumentResponse {
  return {
    id: 1,
    type: 'CV',
    name: 'CV 2026.pdf',
    uploadDate: '2026-11-12',
    archived: false,
    hasFile: true,
    contentType: 'application/pdf',
    fileSize: 240 * 1024,
    createdAt: '2026-11-12T10:00:00Z',
    updatedAt: '2026-11-12T10:00:00Z',
    applicationCount: 0,
    lastSentOn: null,
    ...change,
  }
}
