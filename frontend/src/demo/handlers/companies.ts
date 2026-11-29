import { http, HttpResponse } from 'msw'
import type { Schemas } from '../../shared/api/schemas'
import { API, noContent, notFound, problem } from '../http'
import { db, nextId, now, save, type DemoCompany, type DemoContact } from '../store'
import { blankToNull, toContactResponse } from '../views'

/* Companies and contacts, with the backend's rules: unique company names, no deleting a company with applications. */

type CompanyRequest = Schemas['CompanyRequest']
type ContactRequest = Schemas['ContactRequest']

const byName = (a: DemoCompany, b: DemoCompany) => a.name.localeCompare(b.name)

function findCompany(id: number) {
  return db().companies.find((company) => company.id === id)
}

function findContact(id: number) {
  return db().contacts.find((contact) => contact.id === id)
}

function nameTaken(name: string, exceptId?: number): boolean {
  return db().companies.some((company) => company.id !== exceptId && company.name.toLowerCase() === name.toLowerCase())
}

function applyContact(contact: DemoContact, body: ContactRequest) {
  Object.assign(contact, {
    companyId: body.companyId,
    firstName: body.firstName.trim(),
    lastName: blankToNull(body.lastName),
    position: blankToNull(body.position),
    email: blankToNull(body.email),
    phone: blankToNull(body.phone),
    linkedinUrl: blankToNull(body.linkedinUrl),
    notes: blankToNull(body.notes),
    updatedAt: now(),
  })
}

export const companyHandlers = [
  http.get(`${API}/companies`, () => HttpResponse.json([...db().companies].sort(byName))),

  // Autocomplete: names containing q, those starting with it first; the limit is clamped to 1..20
  http.get(`${API}/companies/lookup`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const term = (params.get('q') ?? '').trim().toLowerCase()
    const limit = Math.min(20, Math.max(1, Number(params.get('limit') ?? 10) || 10))
    const options: Schemas['CompanyOption'][] = db().companies
      .filter((company) => company.name.toLowerCase().includes(term))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(term)) - Number(!b.name.toLowerCase().startsWith(term))
        || byName(a, b))
      .slice(0, limit)
      .map(({ id, name }) => ({ id, name }))
    return HttpResponse.json(options)
  }),

  http.post(`${API}/companies`, async ({ request }) => {
    const body = await request.json() as CompanyRequest
    const name = body.name?.trim()
    if (!name) return problem(400, 'Validation failed', 'name: Company name cannot be blank')
    if (nameTaken(name)) return problem(409, 'Conflict', `Company with name '${name}' already exists`)
    const created = now()
    const company: DemoCompany = {
      id: nextId(),
      name,
      industry: blankToNull(body.industry),
      website: blankToNull(body.website),
      notes: blankToNull(body.notes),
      createdAt: created,
      updatedAt: created,
    }
    db().companies.push(company)
    save()
    return HttpResponse.json(company, { status: 201 })
  }),

  http.get(`${API}/companies/:id`, ({ params }) => {
    const company = findCompany(Number(params.id))
    return company ? HttpResponse.json(company) : notFound('Company', params.id as string)
  }),

  http.put(`${API}/companies/:id`, async ({ params, request }) => {
    const company = findCompany(Number(params.id))
    if (!company) return notFound('Company', params.id as string)
    const body = await request.json() as CompanyRequest
    const name = body.name?.trim()
    if (!name) return problem(400, 'Validation failed', 'name: Company name cannot be blank')
    if (nameTaken(name, company.id)) return problem(409, 'Conflict', `Company with name '${name}' already exists`)
    Object.assign(company, {
      name,
      industry: blankToNull(body.industry),
      website: blankToNull(body.website),
      notes: blankToNull(body.notes),
      updatedAt: now(),
    })
    save()
    return HttpResponse.json(company)
  }),

  http.delete(`${API}/companies/:id`, ({ params }) => {
    const id = Number(params.id)
    if (!findCompany(id)) return notFound('Company', id)
    const applications = db().applications.filter((application) => application.companyId === id).length
    if (applications > 0) {
      return problem(409, 'Conflict', `Company has ${applications} application(s); delete or reassign them first`)
    }
    const data = db()
    const contactIds = data.contacts.filter((contact) => contact.companyId === id).map((contact) => contact.id)
    data.companies = data.companies.filter((company) => company.id !== id)
    data.contacts = data.contacts.filter((contact) => contact.companyId !== id)
    data.history.forEach((entry) => {
      entry.contactIds = entry.contactIds.filter((contactId) => !contactIds.includes(contactId))
    })
    save()
    return noContent()
  }),
]

export const contactHandlers = [
  http.get(`${API}/contacts`, ({ request }) => {
    const companyId = new URL(request.url).searchParams.get('companyId')
    const contacts = db().contacts
      .filter((contact) => companyId === null || contact.companyId === Number(companyId))
      .sort((a, b) => (a.lastName ?? '').localeCompare(b.lastName ?? '') || a.firstName.localeCompare(b.firstName))
    return HttpResponse.json(contacts.map(toContactResponse))
  }),

  http.post(`${API}/contacts`, async ({ request }) => {
    const body = await request.json() as ContactRequest
    if (!body.firstName?.trim()) return problem(400, 'Validation failed', 'firstName: must not be blank')
    if (!findCompany(body.companyId)) return notFound('Company', body.companyId)
    const created = now()
    const contact = { id: nextId(), createdAt: created } as DemoContact
    applyContact(contact, body)
    db().contacts.push(contact)
    save()
    return HttpResponse.json(toContactResponse(contact), { status: 201 })
  }),

  http.get(`${API}/contacts/:id`, ({ params }) => {
    const contact = findContact(Number(params.id))
    return contact ? HttpResponse.json(toContactResponse(contact)) : notFound('Contact', params.id as string)
  }),

  http.put(`${API}/contacts/:id`, async ({ params, request }) => {
    const contact = findContact(Number(params.id))
    if (!contact) return notFound('Contact', params.id as string)
    const body = await request.json() as ContactRequest
    if (!body.firstName?.trim()) return problem(400, 'Validation failed', 'firstName: must not be blank')
    if (!findCompany(body.companyId)) return notFound('Company', body.companyId)
    applyContact(contact, body)
    save()
    return HttpResponse.json(toContactResponse(contact))
  }),

  // Deleting a contact also unlinks it from the history stages it took part in
  http.delete(`${API}/contacts/:id`, ({ params }) => {
    const id = Number(params.id)
    if (!findContact(id)) return notFound('Contact', id)
    const data = db()
    data.contacts = data.contacts.filter((contact) => contact.id !== id)
    data.history.forEach((entry) => {
      entry.contactIds = entry.contactIds.filter((contactId) => contactId !== id)
    })
    save()
    return noContent()
  }),
]
