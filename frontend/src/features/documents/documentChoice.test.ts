import { describe, expect, it } from 'vitest'
import { aDocument } from '../../test/fixtures'
import { lastSentCv, newestActiveCv, newestFirst } from './documentChoice'

const ids = (documents: { id: number }[]) => documents.map(({ id }) => id)

describe('newestFirst', () => {
  it('orders by upload date, then by creation time on the same day', () => {
    const documents = [
      aDocument({ id: 1, uploadDate: '2026-11-01', createdAt: '2026-11-01T08:00:00Z' }),
      aDocument({ id: 2, uploadDate: '2026-11-20', createdAt: '2026-11-20T08:00:00Z' }),
      aDocument({ id: 3, uploadDate: '2026-11-20', createdAt: '2026-11-20T09:00:00Z' }),
    ]
    expect(ids([...documents].sort(newestFirst))).toEqual([3, 2, 1])
  })
})

describe('newestActiveCv', () => {
  it('takes the newest CV that is not archived', () => {
    expect(newestActiveCv([
      aDocument({ id: 1, uploadDate: '2026-10-01' }),
      aDocument({ id: 2, uploadDate: '2026-12-01', archived: true }),
      aDocument({ id: 3, uploadDate: '2026-12-02', type: 'COVER_LETTER' }),
      aDocument({ id: 4, uploadDate: '2026-11-01' }),
    ])?.id).toBe(4)
  })

  it('finds nothing without an active CV', () => {
    expect(newestActiveCv([])).toBeUndefined()
    expect(newestActiveCv([aDocument({ archived: true }), aDocument({ type: 'OTHER' })])).toBeUndefined()
  })

  it('does not reorder the list it was given', () => {
    const documents = [aDocument({ id: 1, uploadDate: '2026-10-01' }), aDocument({ id: 2, uploadDate: '2026-11-01' })]
    newestActiveCv(documents)
    expect(ids(documents)).toEqual([1, 2])
  })
})

describe('lastSentCv', () => {
  it('prefers the active CV sent most recently over a newer upload', () => {
    expect(lastSentCv([
      aDocument({ id: 1, uploadDate: '2026-10-01', lastSentOn: '2026-11-25' }),
      aDocument({ id: 2, uploadDate: '2026-09-01', lastSentOn: '2026-11-10' }),
      aDocument({ id: 3, uploadDate: '2026-12-01' }),
    ])?.id).toBe(1)
  })

  it('takes the newer upload among CVs sent on the same day', () => {
    expect(lastSentCv([
      aDocument({ id: 1, uploadDate: '2026-10-01', lastSentOn: '2026-11-25' }),
      aDocument({ id: 2, uploadDate: '2026-11-01', lastSentOn: '2026-11-25' }),
    ])?.id).toBe(2)
  })

  it('skips archived CVs and other documents, even if sent later', () => {
    expect(lastSentCv([
      aDocument({ id: 1, lastSentOn: '2026-11-01' }),
      aDocument({ id: 2, lastSentOn: '2026-11-30', archived: true }),
      aDocument({ id: 3, lastSentOn: '2026-11-30', type: 'COVER_LETTER' }),
    ])?.id).toBe(1)
  })

  it('falls back to the newest active CV when none was sent yet', () => {
    expect(lastSentCv([
      aDocument({ id: 1, uploadDate: '2026-10-01' }),
      aDocument({ id: 2, uploadDate: '2026-11-01' }),
    ])?.id).toBe(2)
  })
})
