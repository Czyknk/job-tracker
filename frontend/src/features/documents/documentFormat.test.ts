import { describe, expect, it } from 'vitest'
import { aDocument } from '../../test/fixtures'
import { documentMeta, fileKind, formatFileSize, MAX_UPLOAD_MB, usageSummary } from './documentFormat'

describe('fileKind', () => {
  it.each([
    ['application/pdf', 'PDF'],
    ['application/msword', 'Word'],
    ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Word'],
    ['application/vnd.oasis.opendocument.text', 'ODT'],
    ['text/plain', 'Text'],
    ['APPLICATION/PDF', 'PDF'],
  ])('knows %s as %s', (contentType, kind) => {
    expect(fileKind(contentType)).toBe(kind)
  })

  it.each([
    ['image/png', 'PNG'],
    ['text/plain; charset=utf-8', 'PLAIN'],
    ['image/svg+xml', 'SVG'],
  ])('shows the subtype of other types: %s as %s', (contentType, kind) => {
    expect(fileKind(contentType)).toBe(kind)
  })

  it('says "File" when there is no subtype', () => {
    expect(fileKind('pdf')).toBe('File')
    expect(fileKind('')).toBe('File')
  })
})

describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1 KB'],
    [240 * 1024, '240 KB'],
    [1024 * 1024, '1.0 MB'],
    [1.34 * 1024 * 1024, '1.3 MB'],
  ])('writes %i bytes as %s', (bytes, text) => {
    expect(formatFileSize(bytes)).toBe(text)
  })
})

describe('documentMeta', () => {
  it('names the upload day, the kind and the size of the file', () => {
    expect(documentMeta(aDocument())).toBe('Uploaded 12 Nov 2026 · PDF · 240 KB')
  })

  it('says when a document was registered without a file', () => {
    expect(documentMeta(aDocument({ hasFile: false, contentType: null, fileSize: null })))
      .toBe('Uploaded 12 Nov 2026 · no file')
  })

  it('leaves out what is not known about the file', () => {
    expect(documentMeta(aDocument({ contentType: null }))).toBe('Uploaded 12 Nov 2026 · 240 KB')
    expect(documentMeta(aDocument({ fileSize: null }))).toBe('Uploaded 12 Nov 2026 · PDF')
  })
})

describe('usageSummary', () => {
  it('says a document is not used yet', () => {
    expect(usageSummary(aDocument())).toBe('Not used yet')
  })

  it('counts applications with the right plural, and when it was last sent', () => {
    expect(usageSummary(aDocument({ applicationCount: 1, lastSentOn: '2026-11-20' })))
      .toBe('Used in 1 application · last sent 20 Nov 2026')
    expect(usageSummary(aDocument({ applicationCount: 3, lastSentOn: '2026-11-20' })))
      .toBe('Used in 3 applications · last sent 20 Nov 2026')
  })

  it('says when it is attached but not sent yet', () => {
    expect(usageSummary(aDocument({ applicationCount: 2 }))).toBe('Used in 2 applications · not sent yet')
  })
})

it('allows the backend upload limit outside the static demo', () => {
  expect(MAX_UPLOAD_MB).toBe(10)
})
