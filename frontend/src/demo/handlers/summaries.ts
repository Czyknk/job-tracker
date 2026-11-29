import { delay, http, HttpResponse } from 'msw'
import { normalizeLanguageTag } from '../../features/applications/details/summaryLanguages'
import { formatSalary } from '../../features/applications/salary'
import type { Schemas } from '../../shared/api/schemas'
import { EMPLOYMENT_TYPE_LABELS, WORK_MODE_LABELS } from '../../shared/labels'
import { API, noContent, notFound, problem } from '../http'
import { db, nextId, now, save, type DemoApplication, type DemoSummary } from '../store'
import { companyName } from '../views'
import { findApplication } from './applications'

/*
 * AI summaries without AI: "generating" waits a moment and builds a summary from the posting and the tracker
 * fields, in Polish or English (other languages get English). Versions, edits and the pinned one work as in the
 * real API.
 */

const LABELS = {
  en: { role: 'Role', requirements: 'Requirements', technologies: 'Technologies', conditions: 'Conditions' },
  pl: { role: 'Rola', requirements: 'Wymagania', technologies: 'Technologie', conditions: 'Warunki' },
}

// Technology names to look for in a posting, in the spelling they are shown with
const TECHNOLOGIES = [
  'Java', 'Kotlin', 'Spring Boot', 'Spring', 'Python', 'SQL', 'PostgreSQL', 'Oracle', 'Redis', 'Kafka',
  'RabbitMQ', 'Docker', 'Kubernetes', 'Helm', 'Terraform', 'GitHub Actions', 'CI/CD', 'AWS', 'React',
  'TypeScript', 'Airflow', 'dbt', 'Snowflake', 'Spark', 'Testcontainers', 'WebSockets', 'Linux',
]

function toResponse(summary: DemoSummary): Schemas['OfferSummaryResponse'] {
  const { id, summaryText, generatedAt, modelUsed, language, editedAt, pinned } = summary
  return { id, summaryText, generatedAt, modelUsed, language, editedAt, pinned }
}

function summariesOf(applicationId: number): DemoSummary[] {
  return db().summaries
    .filter((summary) => summary.applicationId === applicationId)
    .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt) || b.id - a.id)
}

function findSummary(applicationId: number, summaryId: number) {
  return db().summaries.find((summary) => summary.applicationId === applicationId && summary.id === summaryId)
}

function composeSummary(application: DemoApplication, language: 'en' | 'pl'): string {
  const labels = LABELS[language]
  const description = application.rawDescription ?? ''
  const firstSentence = description.split(/(?<=\.)\s|\n/).map((part) => part.trim()).find(Boolean) ?? ''
  const bullets = description.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('- ')).slice(0, 6)
  const technologies = TECHNOLOGIES.filter((name) =>
    new RegExp(`(^|[^A-Za-z])${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^A-Za-z]|$)`, 'i').test(description))
    // "Spring" is already part of "Spring Boot"
    .filter((name, _, all) => !(name === 'Spring' && all.includes('Spring Boot')))
  const company = companyName(application.companyId)
  const conditions = [
    application.employmentType && EMPLOYMENT_TYPE_LABELS[application.employmentType],
    formatSalary(application.salary),
    application.workMode && WORK_MODE_LABELS[application.workMode],
    application.location,
  ].filter(Boolean).join(', ')

  // The posting is usually in English; without a model to translate it, the Polish version skips its first sentence
  const role = language === 'pl'
    ? `${application.position} w firmie ${company}.`
    : `${application.position} at ${company}. ${firstSentence}`
  return [
    `${labels.role}: ${role.trim()}`,
    ...(bullets.length > 0 ? [`${labels.requirements}:`, ...bullets] : []),
    ...(technologies.length > 0 ? [`${labels.technologies}: ${technologies.join(', ')}`] : []),
    ...(conditions ? [`${labels.conditions}: ${conditions}.`] : []),
  ].join('\n')
}

export const summaryHandlers = [
  http.get(`${API}/applications/:id/summaries`, ({ params }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    return HttpResponse.json(summariesOf(application.id).map(toResponse))
  }),

  // The current summary: the pinned version, otherwise the newest
  http.get(`${API}/applications/:id/summaries/latest`, ({ params }) => {
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    const summaries = summariesOf(application.id)
    const current = summaries.find((summary) => summary.pinned) ?? summaries[0]
    return current ? HttpResponse.json(toResponse(current)) : notFound('OfferSummary for application', application.id)
  }),

  http.post(`${API}/applications/:id/summaries`, async ({ params, request }) => {
    const text = await request.text()
    const requested = (text ? JSON.parse(text) : {}) as Schemas['GenerateSummaryRequest']
    const tag = requested.language?.trim() ? normalizeLanguageTag(requested.language) : 'pl'
    if (!tag) {
      return problem(400, 'Bad request',
        `Unknown language '${requested.language}': expected a BCP 47 language tag such as pl, en or de`)
    }
    const application = findApplication(Number(params.id))
    if (!application) return notFound('JobApplication', params.id as string)
    if (!application.rawDescription?.trim()) {
      return problem(400, 'Bad request', 'The application has no rawDescription to summarize')
    }
    // Long enough to show the "Generating..." state, as a real model call would
    await delay(1500)
    const language = tag.split('-')[0] === 'pl' ? 'pl' : 'en'
    const summary: DemoSummary = {
      id: nextId(),
      applicationId: application.id,
      summaryText: composeSummary(application, language),
      generatedAt: now(),
      modelUsed: 'demo (no AI call)',
      language,
      editedAt: null,
      pinned: false,
    }
    db().summaries.push(summary)
    save()
    return HttpResponse.json(toResponse(summary), { status: 201 })
  }),

  http.put(`${API}/applications/:id/summaries/:summaryId`, async ({ params, request }) => {
    const summary = findSummary(Number(params.id), Number(params.summaryId))
    if (!summary) return notFound('OfferSummary', params.summaryId as string)
    const body = await request.json() as Schemas['EditSummaryRequest']
    const summaryText = body.summaryText?.trim()
    if (!summaryText) return problem(400, 'Validation failed', 'summaryText: must not be blank')
    if (summaryText !== summary.summaryText) {
      summary.summaryText = summaryText
      summary.editedAt = now()
      save()
    }
    return HttpResponse.json(toResponse(summary))
  }),

  // One pinned version per application: pinning another unpins the previous one
  http.put(`${API}/applications/:id/summaries/:summaryId/pin`, ({ params }) => {
    const summary = findSummary(Number(params.id), Number(params.summaryId))
    if (!summary) return notFound('OfferSummary', params.summaryId as string)
    summariesOf(summary.applicationId).forEach((item) => {
      item.pinned = item.id === summary.id
    })
    save()
    return HttpResponse.json(toResponse(summary))
  }),

  http.delete(`${API}/applications/:id/summaries/:summaryId/pin`, ({ params }) => {
    const summary = findSummary(Number(params.id), Number(params.summaryId))
    if (!summary) return notFound('OfferSummary', params.summaryId as string)
    summary.pinned = false
    save()
    return noContent()
  }),

  http.delete(`${API}/applications/:id/summaries/:summaryId`, ({ params }) => {
    const summary = findSummary(Number(params.id), Number(params.summaryId))
    if (!summary) return notFound('OfferSummary', params.summaryId as string)
    db().summaries = db().summaries.filter((item) => item.id !== summary.id)
    save()
    return noContent()
  }),
]
