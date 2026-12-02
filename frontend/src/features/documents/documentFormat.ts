import { IS_STATIC_DEMO } from '../../demo/demoMode'
import { formatDate } from '../../shared/dates'
import type { DocumentResponse } from './documentTypes'

/**
 * The largest file an upload takes, in MB: the backend's spring.servlet.multipart.max-file-size. The static demo
 * keeps files in the browser's storage, so it takes 1 MB (as its mocked upload checks).
 */
export const MAX_UPLOAD_MB = IS_STATIC_DEMO ? 1 : 10

// Content types people know by a short name; others show their subtype ("image/png" → "PNG")
const KNOWN_KINDS: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/msword': 'Word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.oasis.opendocument.text': 'ODT',
  'text/plain': 'Text',
}

export function fileKind(contentType: string): string {
  const known = KNOWN_KINDS[contentType.toLowerCase()]
  if (known) return known
  const subtype = contentType.split('/')[1]?.split(/[;+.]/)[0]
  return subtype ? subtype.toUpperCase() : 'File'
}

/** "240 KB", "1.3 MB"; under 1 KB the bytes themselves. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** "Uploaded 12 Nov 2026 · PDF · 240 KB"; documents registered without a file say so. */
export function documentMeta(document: DocumentResponse): string {
  const parts = [`Uploaded ${formatDate(document.uploadDate)}`]
  if (document.hasFile) {
    if (document.contentType) parts.push(fileKind(document.contentType))
    if (document.fileSize != null) parts.push(formatFileSize(document.fileSize))
  } else {
    parts.push('no file')
  }
  return parts.join(' · ')
}

/** "Used in 3 applications · last sent 20 Nov 2026"; "Not used yet" for a count of 0. */
export function usageSummary(document: DocumentResponse): string {
  const count = document.applicationCount
  if (count === 0) return 'Not used yet'
  const used = `Used in ${count} application${count === 1 ? '' : 's'}`
  return document.lastSentOn ? `${used} · last sent ${formatDate(document.lastSentOn)}` : `${used} · not sent yet`
}
