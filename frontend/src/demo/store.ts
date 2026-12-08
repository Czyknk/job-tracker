import type { Schemas } from '../shared/api/schemas'
import { DEMO_STORAGE_PREFIX } from './demoMode'
import { createSeed } from './seed'

type Application = Schemas['JobApplicationResponse']
type RecruitmentStatus = Application['currentStatus']
type DocumentType = Schemas['DocumentResponse']['type']

/*
 * The demo "database": plain records, much like the backend tables. Values the backend derives (current status,
 * dates found and applied, last change, usage counts) are not stored; the handlers compute them from the history,
 * the same way the backend projects them.
 */

export interface DemoCompany {
  id: number
  name: string
  industry: string | null
  website: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface DemoContact {
  id: number
  companyId: number
  firstName: string
  lastName: string | null
  position: string | null
  email: string | null
  phone: string | null
  linkedinUrl: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface DemoApplication {
  id: number
  companyId: number
  position: string
  offerUrl: string | null
  source: Application['source']
  location: string | null
  workMode: Application['workMode']
  employmentType: Application['employmentType']
  seniorityLevel: Application['seniorityLevel']
  salary: Schemas['SalaryRangeDto'] | null
  rawDescription: string | null
  deadline: string | null
  notes: string | null
  archived: boolean
  nextStepAt: string | null
  nextStepNote: string | null
  /** Optimistic locking, as in the backend: a full update must send the version it read. */
  version: number
  documentIds: number[]
  createdAt: string
  updatedAt: string
}

export interface DemoHistoryEntry {
  id: number
  applicationId: number
  status: RecruitmentStatus
  changedAt: string
  note: string | null
  contactIds: number[]
}

export interface DemoDocument {
  id: number
  type: DocumentType
  name: string
  uploadDate: string
  archived: boolean
  contentType: string | null
  fileSize: number | null
  /** The file as a data URL; null for a document registered without one. */
  dataUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface DemoSummary {
  id: number
  applicationId: number
  summaryText: string
  generatedAt: string
  modelUsed: string | null
  language: string
  editedAt: string | null
  pinned: boolean
}

export interface DemoState {
  /** Bumped whenever the seed or these shapes change, so data saved by an older demo is replaced, not misread. */
  schemaVersion: number
  lastId: number
  companies: DemoCompany[]
  contacts: DemoContact[]
  applications: DemoApplication[]
  history: DemoHistoryEntry[]
  documents: DemoDocument[]
  summaries: DemoSummary[]
}

export const SCHEMA_VERSION = 1

const STATE_KEY = `${DEMO_STORAGE_PREFIX}data`

let state: DemoState | null = null

function load(): DemoState {
  try {
    const saved = localStorage.getItem(STATE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as DemoState
      if (parsed.schemaVersion === SCHEMA_VERSION) return parsed
    }
  } catch {
    // Unreadable or blocked storage: start from the seed
  }
  return createSeed(new Date())
}

/** The demo data, loaded on first use: what this browser saved, or a fresh seed. */
export function db(): DemoState {
  state ??= load()
  return state
}

/**
 * Forgets the data held in memory, so the next db() loads it again: what this browser saved, else a fresh seed
 * (dated from the current time). The tests call it, with storage cleared, so each starts from the seed.
 */
export function resetDemoState(): void {
  state = null
}

/** Thrown when the browser's storage is full, e.g. after uploading several large files. */
export class DemoStorageFullError extends Error {}

/** Saves the data after a change, so it survives a reload. */
export function save(): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(db()))
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') throw new DemoStorageFullError()
    // Storage blocked (private mode in some browsers): the data still lives in memory until the page is left
  }
}

/** A new id, unique across all tables (simpler than one sequence per table, and invisible to the app). */
export function nextId(): number {
  const data = db()
  data.lastId += 1
  return data.lastId
}

export function now(): string {
  return new Date().toISOString()
}
