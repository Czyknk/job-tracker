import type { DocumentResponse } from './documentTypes'

/** Newest first: by upload date, then by creation time for documents uploaded on the same day. */
export function newestFirst(a: DocumentResponse, b: DocumentResponse): number {
  return b.uploadDate.localeCompare(a.uploadDate) || b.createdAt.localeCompare(a.createdAt)
}

/** The CV to preselect when applying: the most recently uploaded one that is not archived. */
export function newestActiveCv(documents: DocumentResponse[]): DocumentResponse | undefined {
  return documents.filter((document) => document.type === 'CV' && !document.archived).sort(newestFirst)[0]
}

/**
 * The CV to preselect when applying: the active one sent most recently (what you are likely to send again), or the
 * newest uploaded one when no active CV was sent yet.
 */
export function lastSentCv(documents: DocumentResponse[]): DocumentResponse | undefined {
  const sent = documents
    .filter((document) => document.type === 'CV' && !document.archived && document.lastSentOn)
    // Same day: the newer upload wins
    .sort((a, b) => (b.lastSentOn ?? '').localeCompare(a.lastSentOn ?? '') || newestFirst(a, b))
  return sent[0] ?? newestActiveCv(documents)
}
