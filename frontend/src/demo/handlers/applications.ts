import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { API, noContent, notFound, problem } from '../http'
import { filterApplications, sortRows } from '../listing'
import { localDate, startOfLocalDay, timelineProblem, isTerminal, sortHistory } from '../rules'
import { db, nextId, now, save, type DemoApplication, type DemoHistoryEntry } from '../store'
import {
  blankToNull,
  derived,
  historyOf,
  toApplicationResponse,
  toHistoryResponse,
  toListItem,
  touch,
} from '../views'

type CreateRequest = Schemas['CreateJobApplicationRequest']
type UpdateRequest = Schemas['UpdateJobApplicationRequest']
type StatusRequest = Schemas['ChangeStatusRequest']

const STALE_VERSION = 'urn:job-tracker:problem:stale-version'

export function findApplication(id: number): DemoApplication | undefined {
  return db().applications.find((application) => application.id === id)
}

function conflict(detail: string) {
  return problem(409, 'Conflict', detail)
}

function badRequest(detail: string) {
  return problem(400, 'Bad request', detail)
}

/** A date or time the user picked may not be in the future (@PastOrPresent on the backend). */
function inFuture(instant: string | null | undefined): boolean {
  return Boolean(instant) && Date.parse(instant!) > Date.now() + 60_000
}

/** "pracuj.pl/praca/x" for any spelling of the same offer page (scheme, www, query and a trailing slash ignored). */
function offerKey(url: string | null | undefined): string | null {
  if (!url?.trim()) return null
  try {
    const parsed = new URL(url.includes('://') ? url.trim() : `https://${url.trim()}`)
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
    return `${host}${parsed.pathname.toLowerCase().replace(/\/+$/, '')}`
  } catch {
    return null
  }
}

function normalizedTitle(position: string | null | undefined): string | null {
  return position?.trim() ? position.trim().replace(/\s+/g, ' ').toLowerCase() : null
}

/** The company of a new application: by id, or by name (an existing one ignoring case, otherwise a new one). */
function resolveCompany(request: CreateRequest): number | Response {
  const byName = Boolean(request.companyName?.trim())
  if ((request.companyId == null) === !byName) return badRequest('Give either companyId or companyName')
  if (request.companyId != null) {
    return db().companies.some((company) => company.id === request.companyId)
      ? request.companyId
      : notFound('Company', request.companyId)
  }
  const name = request.companyName!.trim()
  const existing = db().companies.find((company) => company.name.toLowerCase() === name.toLowerCase())
  if (existing) return existing.id
  const created = now()
  const company = {
    id: nextId(), name, industry: null, website: null, notes: null, createdAt: created, updatedAt: created,
  }
  db().companies.push(company)
  return company.id
}

/** Adds a history entry; the backend's changeStatus. Returns the entry, or the error response. */
function addStatus(
  application: DemoApplication,
  status: DemoHistoryEntry['status'],
  changedAt: string | null | undefined,
  note: string | null | undefined,
  contactIds: number[] = [],
): DemoHistoryEntry | Response {
  const current = derived(application).currentStatus
  if (isTerminal(current)) {
    return conflict(`Cannot change status from ${current} to ${status}: ${current} is a final status`)
  }
  const missingContact = contactIds.find((id) => !db().contacts.some((contact) => contact.id === id))
  if (missingContact !== undefined) return notFound('Contact', missingContact)

  const entry: DemoHistoryEntry = {
    id: nextId(),
    applicationId: application.id,
    status,
    changedAt: changedAt ?? now(),
    note: blankToNull(note),
    contactIds,
  }
  const timeline = sortHistory([...historyOf(application.id), entry])
  // An earlier date records a past stage; a final status must still be the last one
  if (isTerminal(status) && timeline.at(-1) !== entry) {
    return conflict('A final status must be the last history entry')
  }
  db().history.push(entry)
  touch(application)
  return entry
}

export const applicationHandlers = [
  http.get(`${API}/applications`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const rows = filterApplications(db().applications, params)
    const sorts = params.getAll('sort')
    const sorted = sortRows(rows, sorts.length > 0 ? sorts : ['lastStatusChangedAt,desc'])
    if (typeof sorted === 'string') return badRequest(sorted)
    const page = Math.max(0, Number(params.get('page') ?? 0))
    const size = Math.min(100, Math.max(1, Number(params.get('size') ?? 20)))
    const body: Schemas['PageResponseJobApplicationListItem'] = {
      content: sorted.slice(page * size, page * size + size).map((row) => toListItem(row.application)),
      page,
      size,
      totalElements: sorted.length,
      totalPages: Math.ceil(sorted.length / size),
    }
    return HttpResponse.json(body)
  }),

  http.get(`${API}/applications/duplicates`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const key = offerKey(params.get('offerUrl'))
    const companyId = params.has('companyId') ? Number(params.get('companyId')) : null
    const title = normalizedTitle(params.get('position'))
    const newestFirst = (a: DemoApplication, b: DemoApplication) =>
      derived(b).dateFound.localeCompare(derived(a).dateFound) || b.id - a.id
    const found = new Map<number, Schemas['DuplicateCandidate']>()
    const add = (application: DemoApplication, reason: Schemas['DuplicateCandidate']['reason']) => {
      if (found.has(application.id)) return
      const { currentStatus, dateFound } = derived(application)
      const item = toListItem(application)
      found.set(application.id, {
        id: application.id, position: item.position, companyName: item.companyName,
        currentStatus, archived: application.archived, dateFound, reason,
      })
    }
    const all = [...db().applications].sort(newestFirst)
    if (key) all.filter((a) => offerKey(a.offerUrl) === key).forEach((a) => add(a, 'SAME_URL'))
    if (companyId !== null && title) {
      all.filter((a) => a.companyId === companyId && normalizedTitle(a.position) === title)
        .forEach((a) => add(a, 'SAME_COMPANY_POSITION'))
    }
    return HttpResponse.json([...found.values()].slice(0, 5))
  }),

  http.post(`${API}/applications`, async ({ request }) => {
    const body = await request.json() as CreateRequest
    if (!body.position?.trim()) return problem(400, 'Validation failed', 'position: must not be blank')
    const dateFound = body.dateFound ?? localDate(now())
    if (body.dateApplied && body.dateApplied < dateFound) return badRequest('dateApplied cannot be before dateFound')
    const companyId = resolveCompany(body)
    if (companyId instanceof Response) return companyId

    const created = now()
    const application: DemoApplication = {
      id: nextId(),
      companyId,
      position: body.position.trim(),
      offerUrl: blankToNull(body.offerUrl),
      source: body.source ?? 'OTHER',
      location: blankToNull(body.location),
      workMode: body.workMode ?? null,
      employmentType: body.employmentType ?? null,
      seniorityLevel: body.seniorityLevel ?? null,
      salary: body.salary ?? null,
      rawDescription: blankToNull(body.rawDescription),
      deadline: body.deadline ?? null,
      notes: blankToNull(body.notes),
      archived: false,
      nextStepAt: body.nextStepAt ?? null,
      nextStepNote: blankToNull(body.nextStepNote),
      version: 0,
      documentIds: [],
      createdAt: created,
      updatedAt: created,
    }
    db().applications.push(application)
    db().history.push({
      id: nextId(), applicationId: application.id, status: 'FOUND',
      changedAt: startOfLocalDay(dateFound), note: null, contactIds: [],
    })
    if (body.dateApplied) {
      db().history.push({
        id: nextId(), applicationId: application.id, status: 'APPLIED',
        changedAt: startOfLocalDay(body.dateApplied), note: null, contactIds: [],
      })
    }
    save()
    return HttpResponse.json(toApplicationResponse(application), { status: 201 })
  }),

  http.get(`${API}/applications/:id`, ({ params }) => {
    const application = findApplication(Number(params.id))
    return application
      ? HttpResponse.json(toApplicationResponse(application))
      : notFound('JobApplication', params.id as string)
  }),

  http.put(`${API}/applications/:id`, async ({ params, request }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const body = await request.json() as UpdateRequest
    if (body.version !== application.version) {
      return problem(409, 'Stale version', 'The application was modified in the meantime; reload it and try again',
        STALE_VERSION)
    }
    if (body.dateApplied && body.dateApplied < body.dateFound) {
      return badRequest('dateApplied cannot be before dateFound')
    }
    if (!db().companies.some((company) => company.id === body.companyId)) return notFound('Company', body.companyId)

    // Dates on the application are projections of the history: push the edited ones back into it
    const history = historyOf(application.id)
    const proposed = history.map((entry) => ({ ...entry }))
    proposed[0].changedAt = startOfLocalDay(body.dateFound)
    const applied = proposed.find((entry) => entry.status === 'APPLIED')
    let removedApplied: number | null = null
    let addedApplied: DemoHistoryEntry | null = null
    if (!body.dateApplied && applied) {
      removedApplied = applied.id
    } else if (body.dateApplied && applied) {
      applied.changedAt = startOfLocalDay(body.dateApplied)
    } else if (body.dateApplied) {
      addedApplied = {
        id: nextId(), applicationId: application.id, status: 'APPLIED',
        changedAt: startOfLocalDay(body.dateApplied), note: null, contactIds: [],
      }
    }
    const timeline = sortHistory([
      ...proposed.filter((entry) => entry.id !== removedApplied),
      ...(addedApplied ? [addedApplied] : []),
    ])
    const invalid = timelineProblem(timeline)
    if (invalid) return conflict(invalid)

    db().history = [
      ...db().history.filter((entry) => entry.applicationId !== application.id),
      ...timeline,
    ]
    Object.assign(application, {
      companyId: body.companyId,
      position: body.position.trim(),
      offerUrl: blankToNull(body.offerUrl),
      source: body.source,
      location: blankToNull(body.location),
      workMode: body.workMode ?? null,
      employmentType: body.employmentType ?? null,
      seniorityLevel: body.seniorityLevel ?? null,
      salary: body.salary ?? null,
      rawDescription: blankToNull(body.rawDescription),
      deadline: body.deadline ?? null,
      notes: blankToNull(body.notes),
      nextStepAt: body.nextStepAt ?? null,
      nextStepNote: blankToNull(body.nextStepNote),
    })
    touch(application)
    save()
    return HttpResponse.json(toApplicationResponse(application))
  }),

  http.delete(`${API}/applications/:id`, ({ params }) => {
    const id = Number(params.id)
    if (!findApplication(id)) return notFound('JobApplication', id)
    const data = db()
    data.applications = data.applications.filter((application) => application.id !== id)
    data.history = data.history.filter((entry) => entry.applicationId !== id)
    data.summaries = data.summaries.filter((summary) => summary.applicationId !== id)
    save()
    return noContent()
  }),

  http.put(`${API}/applications/:id/notes`, async ({ params, request }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const body = await request.json() as Schemas['NotesRequest']
    application.notes = blankToNull(body.notes)
    touch(application)
    save()
    return HttpResponse.json(toApplicationResponse(application))
  }),

  http.put(`${API}/applications/:id/next-step`, async ({ params, request }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const body = await request.json() as Schemas['NextStepRequest']
    application.nextStepAt = body.nextStepAt ?? null
    application.nextStepNote = blankToNull(body.nextStepNote)
    touch(application)
    save()
    return HttpResponse.json(toApplicationResponse(application))
  }),

  ...(['archive', 'unarchive'] as const).map((action) =>
    http.post(`${API}/applications/:id/${action}`, ({ params }) => {
      const application = findApplication(Number(params.id))
      if (!application) return notFound('JobApplication', params.id as string)
      application.archived = action === 'archive'
      touch(application)
      save()
      return HttpResponse.json(toApplicationResponse(application))
    })),

  http.post(`${API}/applications/:id/status`, async ({ params, request }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const body = await request.json() as StatusRequest
    if (inFuture(body.changedAt)) {
      return problem(400, 'Validation failed', 'changedAt: must be a date in the past or in the present')
    }
    const entry = addStatus(application, body.status, body.changedAt, body.note, body.contactIds ?? [])
    if (entry instanceof Response) return entry
    save()
    return HttpResponse.json(toHistoryResponse(entry), { status: 201 })
  }),

  http.post(`${API}/applications/:id/apply`, async ({ params, request }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const text = await request.text()
    const body = (text ? JSON.parse(text) : {}) as Schemas['ApplyRequest']
    const { currentStatus, dateApplied, dateFound } = derived(application)
    if (dateApplied) return conflict(`The application is already applied (dateApplied ${dateApplied})`)
    if (currentStatus !== 'FOUND') {
      return conflict(`Only an application in FOUND can be marked as applied; current status is ${currentStatus}`)
    }
    if (inFuture(body.appliedAt)) {
      return problem(400, 'Validation failed', 'appliedAt: must be a date in the past or in the present')
    }
    const appliedAt = body.appliedAt ?? now()
    if (localDate(appliedAt) < dateFound) return badRequest('dateApplied cannot be before dateFound')
    // Documents first: a missing or archived one stops the operation before the history changes
    for (const documentId of body.documentIds ?? []) {
      const document = db().documents.find((item) => item.id === documentId)
      if (!document) return notFound('Document', documentId)
      if (document.archived && !application.documentIds.includes(documentId)) {
        return conflict(`Document ${documentId} is archived and cannot be attached`)
      }
    }
    for (const documentId of body.documentIds ?? []) {
      if (!application.documentIds.includes(documentId)) application.documentIds.push(documentId)
    }
    const entry = addStatus(application, 'APPLIED', appliedAt, body.note)
    if (entry instanceof Response) return entry
    save()
    return HttpResponse.json(toApplicationResponse(application))
  }),

  http.get(`${API}/applications/:id/history`, ({ params }) => {
    const id = Number(params.id)
    if (!findApplication(id)) return notFound('JobApplication', id)
    return HttpResponse.json(historyOf(id).map(toHistoryResponse))
  }),
]
