import type { DocumentResponse } from './documentTypes'

/** Newest first: by upload date, then by creation time for documents uploaded on the same day. */
export function newestFirst(a: DocumentResponse, b: DocumentResponse): number {
  return b.uploadDate.localeCompare(a.uploadDate) || b.createdAt.localeCompare(a.createdAt)
}

/** The CV to preselect when applying: the most recently uploaded one that is not archived. */
export function newestActiveCv(documents: DocumentResponse[]): DocumentResponse | undefined {
  return documents.filter((document) => document.type === 'CV' && !document.archived).sort(newestFirst)[0]
}
