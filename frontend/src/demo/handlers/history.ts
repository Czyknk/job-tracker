import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { API, noContent, notFound, problem } from '../http'
import { sortHistory, timelineProblem } from '../rules'
import { db, save } from '../store'
import { blankToNull, historyOf, toHistoryResponse, touch } from '../views'
import { findApplication } from './applications'

/*
 * Correcting the history, like StatusHistoryCorrectionService: the changed timeline is checked as a whole before
 * anything is saved, and the current status and dates follow from it.
 */

function findEntry(applicationId: number, entryId: number) {
  return db().history.find((entry) => entry.applicationId === applicationId && entry.id === entryId)
}

export const historyHandlers = [
  http.put(`${API}/applications/:applicationId/history/:entryId`, async ({ params, request }) => {
    const application = findApplication(Number(params.applicationId))
    if (!application) return notFound('JobApplication', params.applicationId as string)
    const entry = findEntry(application.id, Number(params.entryId))
    if (!entry) return notFound('StatusHistory entry', params.entryId as string)
    const body = await request.json() as Schemas['CorrectHistoryEntryRequest']
    if (Date.parse(body.changedAt) > Date.now() + 60_000) {
      return problem(400, 'Validation failed', 'changedAt: must be a date in the past or in the present')
    }

    const proposed = sortHistory(historyOf(application.id).map((item) =>
      item.id === entry.id ? { ...item, status: body.status, changedAt: body.changedAt } : item))
    const invalid = timelineProblem(proposed)
    if (invalid) return problem(409, 'Conflict', invalid)

    entry.status = body.status
    entry.changedAt = body.changedAt
    entry.note = blankToNull(body.note)
    touch(application)
    save()
    return HttpResponse.json(toHistoryResponse(entry))
  }),

  http.delete(`${API}/applications/:applicationId/history/:entryId`, ({ params }) => {
    const application = findApplication(Number(params.applicationId))
    if (!application) return notFound('JobApplication', params.applicationId as string)
    const entry = findEntry(application.id, Number(params.entryId))
    if (!entry) return notFound('StatusHistory entry', params.entryId as string)
    const remaining = historyOf(application.id).filter((item) => item.id !== entry.id)
    if (remaining.length === 0) return problem(409, 'Conflict', 'An application must keep at least one history entry')
    if (!remaining.some((item) => item.status === 'FOUND')) {
      return problem(409, 'Conflict', 'An application must keep a FOUND history entry')
    }
    const invalid = timelineProblem(remaining)
    if (invalid) return problem(409, 'Conflict', invalid)

    db().history = db().history.filter((item) => item.id !== entry.id)
    touch(application)
    save()
    return noContent()
  }),

  ...(['put', 'delete'] as const).map((method) =>
    http[method](`${API}/applications/:applicationId/history/:entryId/contacts/:contactId`, ({ params }) => {
      const entry = findEntry(Number(params.applicationId), Number(params.entryId))
      if (!entry) return notFound('StatusHistory entry', params.entryId as string)
      const contactId = Number(params.contactId)
      if (method === 'put') {
        if (!db().contacts.some((contact) => contact.id === contactId)) return notFound('Contact', contactId)
        if (!entry.contactIds.includes(contactId)) entry.contactIds.push(contactId)
      } else {
        entry.contactIds = entry.contactIds.filter((id) => id !== contactId)
      }
      save()
      return noContent()
    })),
]
