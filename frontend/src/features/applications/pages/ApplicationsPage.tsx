import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { useSettings } from '../../../shared/api/useSettings'
import { relativeDays } from '../../../shared/dates'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { WORK_MODE_LABELS } from '../../../shared/labels'
import { RECRUITMENT_STATUSES, STATUS_META, statusLabel } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useAuth } from '../../auth/useAuth'
import { listCompanies } from '../../companies/companyApi'
import type { CompanyResponse } from '../../companies/companyTypes'
import { listApplications, type ApplicationListParams } from '../applicationApi'
import { useQuickAdd } from '../quickAdd/useQuickAdd'
import type { ApplicationListItem, RecruitmentStatus } from '../applicationTypes'
import { rowCues } from '../listCues'
import {
  CLEARED_FILTERS,
  hasFilters,
  LIST_CUES,
  LIST_SORTS,
  LIST_VIEWS,
  type ListCue,
  type ListQuery,
  type ListSort,
  type ListView,
  parseListQuery,
  toApiParams,
  toSearchParams,
} from '../listQuery'
import { formatSalary } from '../salary'
import styles from './ApplicationsPage.module.css'

/** Typing pauses this long before the search reaches the URL (and the API). */
const SEARCH_DELAY_MS = 300

interface LoadedPage {
  /** The URL query the data belongs to; while it differs from the current one, a newer request is running. */
  key: string | null
  items: ApplicationListItem[]
  totalPages: number
}

const EMPTY_VIEW: Record<ListView, { title: string, message: string }> = {
  active: { title: 'No active applications', message: 'Add an offer you are interested in to start tracking it.' },
  closed: { title: 'Nothing to clean up', message: 'Finished applications that are not archived show up here.' },
  archived: { title: 'No archived applications', message: 'Archive finished applications to keep the lists short.' },
  all: { title: 'No applications yet', message: 'Add the first offer you are interested in to start tracking it.' },
}

export function ApplicationsPage() {
  const { accessToken, canWrite } = useAuth()
  const settings = useSettings()
  const { openQuickAdd } = useQuickAdd()
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseListQuery(searchParams), [searchParams])
  // What the API is asked for; null while a quick filter waits for the thresholds. Without a quick filter the
  // thresholds are not part of the request, so their arrival does not trigger a second request.
  const requestKey = query.cue && !settings ? null : JSON.stringify(toApiParams(query, settings))

  const [loaded, setLoaded] = useState<LoadedPage | null>(null)
  const [failure, setFailure] = useState<{ key: string | null, message: string } | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [companies, setCompanies] = useState<CompanyResponse[]>([])

  // The search box shows what is typed; the URL gets it after a pause
  const [searchText, setSearchText] = useState(query.q)
  const [syncedQ, setSyncedQ] = useState(query.q)
  if (query.q !== syncedQ) {
    // The URL changed from outside (back button, "Clear filters"): show its value. Our own update only trims,
    // so keep what is typed then, including a trailing space before the next word.
    setSyncedQ(query.q)
    if (query.q.trim() !== searchText.trim()) setSearchText(query.q)
  }

  useEffect(() => {
    if (!accessToken) return
    let active = true
    listCompanies(accessToken)
      .then((result) => {
        if (active) setCompanies(result)
      })
      // Without companies the filter just offers "All companies"; the list itself still works
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [accessToken])

  useEffect(() => {
    if (!accessToken || requestKey === null) return
    let active = true
    listApplications(accessToken, JSON.parse(requestKey) as ApplicationListParams)
      .then((page) => {
        if (!active) return
        setLoaded({ key: requestKey, items: page.content, totalPages: page.totalPages })
        setFailure(null)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setFailure({ key: requestKey, message: problemMessage(requestError, 'Unable to load applications.') })
      })
    return () => {
      active = false
    }
  }, [accessToken, requestKey, reloadKey])

  useEffect(() => {
    if (searchText.trim() === query.q.trim()) return
    const timer = window.setTimeout(() => {
      // replace: typing a word should not leave one history entry per letter
      setSearchParams(
        (current) => toSearchParams({ ...parseListQuery(current), q: searchText, page: 0 }),
        { replace: true },
      )
    }, SEARCH_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [query.q, searchText, setSearchParams])

  /** Applies filter changes as a new history entry; any change but paging starts at the first page. */
  function update(changes: Partial<ListQuery>) {
    setSearchParams((current) => toSearchParams({ ...parseListQuery(current), page: 0, ...changes }))
  }

  function linkTo(changes: Partial<ListQuery>) {
    const search = toSearchParams({ ...query, page: 0, ...changes }).toString()
    return { search: search ? `?${search}` : '' }
  }

  function retry() {
    setFailure(null)
    setReloadKey((current) => current + 1)
  }

  const error = failure?.key === requestKey ? failure.message : ''
  const refreshing = loaded !== null && loaded.key !== requestKey && !error
  const filtered = hasFilters(query)

  return (
    <section className="content-card">
      <PageHeader
        title="Applications"
        actions={canWrite && (
          <button type="button" className="button-primary" onClick={openQuickAdd}>
            Add application
          </button>
        )}
      />

      <div className={styles.toolbar}>
        <nav className={styles.segmented} aria-label="Which applications">
          {(Object.keys(LIST_VIEWS) as ListView[]).map((view) => (
            <Link
              key={view}
              className={styles.segment}
              to={linkTo({ view })}
              aria-current={query.view === view ? 'page' : undefined}
            >
              {LIST_VIEWS[view].label}
            </Link>
          ))}
        </nav>

        <label className={styles.sort}>
          Sort
          <select value={query.sort} onChange={(event) => update({ sort: event.target.value as ListSort })}>
            {(Object.keys(LIST_SORTS) as ListSort[]).map((sort) => (
              <option key={sort} value={sort}>{LIST_SORTS[sort].label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.filters}>
        <label className={styles.search}>
          Search
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Position, company, location..."
          />
        </label>
        <label>
          Status
          <select
            value={query.status ?? ''}
            onChange={(event) => update({ status: (event.target.value || undefined) as RecruitmentStatus | undefined })}
          >
            <option value="">All statuses</option>
            {RECRUITMENT_STATUSES.map((item) => (
              <option key={item} value={item}>{statusLabel(item)}</option>
            ))}
          </select>
        </label>
        <label>
          Company
          <select
            value={query.companyId ?? ''}
            onChange={(event) => update({ companyId: event.target.value ? Number(event.target.value) : undefined })}
          >
            <option value="">All companies</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </select>
        </label>
      </div>

      {query.view === 'active' && settings && (
        <div className={styles.quickFilters} role="group" aria-label="Quick filters">
          {(Object.keys(LIST_CUES) as ListCue[]).map((cue) => (
            <button
              key={cue}
              type="button"
              className={styles.chipToggle}
              aria-pressed={query.cue === cue}
              onClick={() => update({ cue: query.cue === cue ? undefined : cue })}
            >
              {LIST_CUES[cue]}
              <span className={styles.chipHint}>
                {cue === 'stale' ? ` ${settings.staleDays}+ days` : ` ${settings.deadlineDays} days`}
              </span>
            </button>
          ))}
        </div>
      )}

      {filtered && (
        <p className={styles.clearRow}>
          <Link className={styles.clear} to={linkTo(CLEARED_FILTERS)}>Clear filters</Link>
        </p>
      )}

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loaded === null ? (
        <LoadingState label="Loading applications" />
      ) : loaded.items.length === 0 ? (
        filtered ? (
          <EmptyState
            title="No applications match these filters"
            action={(
              <Link className="button-secondary" to={linkTo(CLEARED_FILTERS)}>
                Clear filters
              </Link>
            )}
          />
        ) : (
          <EmptyState
            title={EMPTY_VIEW[query.view].title}
            message={EMPTY_VIEW[query.view].message}
            action={canWrite && (query.view === 'active' || query.view === 'all') && (
              <button type="button" className="button-primary" onClick={openQuickAdd}>Add application</button>
            )}
          />
        )
      ) : (
        <ul className={styles.list} aria-busy={refreshing}>
          {loaded.items.map((application) => {
            const cues = rowCues(application, settings)
            const facts = [
              application.companyName,
              application.location,
              application.workMode && WORK_MODE_LABELS[application.workMode],
              formatSalary(application.salary),
            ].filter(Boolean)
            return (
              <li key={application.id}>
                <Link
                  className={styles.row}
                  to={`/applications/${application.id}`}
                  data-status-color={STATUS_META[application.currentStatus].color}
                  data-archived={application.archived || undefined}
                >
                  <div className={styles.main}>
                    <span className={styles.position}>{application.position}</span>
                    <p className={styles.facts}>
                      {facts.map((fact, index) => <span key={index}>{fact}</span>)}
                    </p>
                    {cues.length > 0 && (
                      <ul className={styles.cues}>
                        {cues.map((cue) => (
                          <li key={cue.kind} className={styles.cue} data-warning={cue.warning || undefined}>
                            {cue.label}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className={styles.side}>
                    <div className={styles.badges}>
                      {application.archived && <span className={styles.archivedChip}>Archived</span>}
                      <StatusBadge status={application.currentStatus} />
                    </div>
                    <time className={styles.updated} dateTime={application.lastStatusChangedAt}>
                      Updated {relativeDays(application.lastStatusChangedAt)}
                    </time>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {!error && loaded !== null && loaded.totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            type="button"
            className="button-secondary"
            disabled={query.page === 0}
            onClick={() => update({ page: query.page - 1 })}
          >
            Previous
          </button>
          <span>Page {query.page + 1} of {loaded.totalPages}</span>
          <button
            type="button"
            className="button-secondary"
            disabled={query.page + 1 >= loaded.totalPages}
            onClick={() => update({ page: query.page + 1 })}
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
