import type { Schemas } from '../shared/api/schemas'
import { currentStatus, dateApplied, dateFound, lastStatusChangedAt, sortHistory } from './rules'
import { db, now, type DemoApplication, type DemoContact, type DemoHistoryEntry } from './store'

/*
 * Turns demo records into the API's response shapes, computing what the backend derives: the current status and
 * dates from the history, and company names from their ids.
 */

export function companyName(companyId: number): string {
  return db().companies.find((company) => company.id === companyId)?.name ?? 'Unknown company'
}

/** The history of an application in timeline order (FOUND first). */
export function historyOf(applicationId: number): DemoHistoryEntry[] {
  return sortHistory(db().history.filter((entry) => entry.applicationId === applicationId))
}

/** The values the backend keeps as projections of the history. */
export function derived(application: DemoApplication) {
  const history = historyOf(application.id)
  return {
    currentStatus: currentStatus(history),
    dateFound: dateFound(history),
    dateApplied: dateApplied(history),
    lastStatusChangedAt: lastStatusChangedAt(history),
  }
}

export function toListItem(application: DemoApplication): Schemas['JobApplicationListItem'] {
  return {
    id: application.id,
    companyId: application.companyId,
    companyName: companyName(application.companyId),
    position: application.position,
    offerUrl: application.offerUrl,
    source: application.source,
    location: application.location,
    workMode: application.workMode,
    employmentType: application.employmentType,
    seniorityLevel: application.seniorityLevel,
    salary: application.salary,
    deadline: application.deadline,
    ...derived(application),
    archived: application.archived,
    nextStepAt: application.nextStepAt,
    nextStepNote: application.nextStepNote,
    version: application.version,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
  }
}

export function toApplicationResponse(application: DemoApplication): Schemas['JobApplicationResponse'] {
  return {
    ...toListItem(application),
    rawDescription: application.rawDescription,
    notes: application.notes,
  }
}

export function toContactResponse(contact: DemoContact): Schemas['ContactResponse'] {
  return { ...contact, companyName: companyName(contact.companyId) }
}

export function toHistoryResponse(entry: DemoHistoryEntry): Schemas['StatusHistoryResponse'] {
  const contacts = db().contacts.filter((contact) => entry.contactIds.includes(contact.id))
  return {
    id: entry.id,
    status: entry.status,
    changedAt: entry.changedAt,
    note: entry.note,
    contacts: contacts.map(toContactResponse),
  }
}

/** A change of the application row: the backend bumps the version (optimistic locking) and updatedAt. */
export function touch(application: DemoApplication): void {
  application.version += 1
  application.updatedAt = now()
}

export function blankToNull(value: string | null | undefined): string | null {
  return value == null || value.trim() === '' ? null : value.trim()
}
