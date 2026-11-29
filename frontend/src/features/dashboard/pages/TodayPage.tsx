import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { formatDayHeading, formatLongDate, formatTime, relativeTime, toIsoDate } from '../../../shared/dates'
import { SHELL_LABELS } from '../../../shared/labels'
import { OPEN_STATUSES, statusLabel } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useToast } from '../../../shared/ui/useToast'
import { changeApplicationStatus, deleteHistoryEntry } from '../../applications/applicationApi'
import type { ApplicationListItem } from '../../applications/applicationTypes'
import type { DetailsNavigationState } from '../../applications/navigationState'
import { useQuickAdd } from '../../applications/quickAdd/useQuickAdd'
import { useAuth } from '../../auth/useAuth'
import { getDashboard } from '../dashboardApi'
import type { AttentionReason, DashboardResponse } from '../dashboardTypes'
import { attentionCue } from '../todayCues'

/** The attention groups in the order the API sends them, with the list view that shows all of them. */
const ATTENTION_GROUPS: { reason: AttentionReason, title: string, seeAll: string }[] = [
  { reason: 'DEADLINE_SOON', title: 'Deadline soon', seeAll: '/applications?cue=deadline&sort=deadline' },
  { reason: 'NO_RESPONSE', title: 'No response', seeAll: '/applications?cue=stale' },
  { reason: 'NOT_APPLIED_YET', title: 'Not applied yet', seeAll: '/applications?status=FOUND&sort=found' },
]

export function TodayPage() {
  const { accessToken, canWrite } = useAuth()
  const { openQuickAdd } = useQuickAdd()
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  // Read once: the heading stays put while the page is open
  const [today] = useState(() => new Date())

  useEffect(() => {
    if (!accessToken) return
    let active = true
    getDashboard(accessToken)
      .then((result) => {
        if (!active) return
        setDashboard(result)
        setError('')
      })
      .catch((requestError: unknown) => {
        if (active) setError(problemMessage(requestError, 'Unable to load the overview.'))
      })
    return () => {
      active = false
    }
  }, [accessToken, reloadKey])

  function retry() {
    setError('')
    setDashboard(null)
    setReloadKey((current) => current + 1)
  }

  // After an action: fetch again but keep showing the current data meanwhile
  function refresh() {
    setReloadKey((current) => current + 1)
  }

  return (
    <div className="today">
      <div className="page-header today-header">
        <div>
          <p className="eyebrow">{SHELL_LABELS.today}</p>
          <h1>{formatLongDate(today)}</h1>
        </div>
        {canWrite && (
          <button type="button" className="button-primary" onClick={openQuickAdd}>
            {SHELL_LABELS.newApplication}
          </button>
        )}
      </div>

      {error ? (
        <section className="content-card"><ErrorState message={error} onRetry={retry} /></section>
      ) : dashboard === null ? (
        <section className="content-card"><LoadingState label="Loading the overview" rows={4} /></section>
      ) : (
        <div className="today-grid">
          <div className="today-column">
            <NeedsAttention dashboard={dashboard} canWrite={canWrite} onChanged={refresh} />
            <Upcoming items={dashboard.upcoming} />
          </div>
          <div className="today-column">
            <InProgress counts={dashboard.activeByStatus} />
            <RecentActivity items={dashboard.recentActivity} />
          </div>
        </div>
      )}
    </div>
  )
}

function TodaySection({ title, titleId, aside, children }: {
  title: string
  titleId: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="content-card today-section" aria-labelledby={titleId}>
      <div className="today-section-header">
        <h2 id={titleId}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function SectionEmpty({ children }: { children: ReactNode }) {
  return <p className="today-empty">{children}</p>
}

function ApplicationLink({ application }: { application: Pick<ApplicationListItem, 'id' | 'position' | 'companyName'> }) {
  return (
    <Link className="today-item-title" to={`/applications/${application.id}`}>
      <strong>{application.position}</strong>
      <span>{application.companyName}</span>
    </Link>
  )
}

function NeedsAttention({ dashboard, canWrite, onChanged }: {
  dashboard: DashboardResponse
  canWrite: boolean
  onChanged: () => void
}) {
  const { accessToken } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  // The application being marked as ghosted, so its button cannot be pressed twice
  const [pendingId, setPendingId] = useState<number | null>(null)

  /** No response for long: one click to close it as ghosted, with Undo (it can still move on later). */
  async function markGhosted(application: ApplicationListItem) {
    if (!accessToken) return
    setPendingId(application.id)
    try {
      const entry = await changeApplicationStatus(application.id, {
        status: 'GHOSTED',
        changedAt: null,
        note: null,
        contactIds: [],
      }, accessToken)
      onChanged()
      toast.show({
        message: `Marked ${application.position} as ghosted`,
        action: {
          label: 'Undo',
          onAction: () => {
            // Deleting the entry restores the previous status
            deleteHistoryEntry(application.id, entry.id, accessToken)
              .then(() => toast.show({ message: 'Status change undone' }))
              .catch((requestError: unknown) => toast.show({
                message: problemMessage(requestError, 'Unable to undo the status change.'),
              }))
              .finally(onChanged)
          },
        },
      })
    } catch (requestError) {
      toast.show({ message: problemMessage(requestError, 'Unable to change the status.') })
    } finally {
      setPendingId(null)
    }
  }

  /** Applying needs the CV choice and the rest of the apply dialog, so it happens on the details page. */
  function openApply(application: ApplicationListItem) {
    const state: DetailsNavigationState = { openApply: true }
    navigate(`/applications/${application.id}`, { state })
  }

  const groups = ATTENTION_GROUPS
    .map((group) => ({ ...group, items: dashboard.needsAttention.filter((item) => item.reason === group.reason) }))
    .filter((group) => group.items.length > 0)

  return (
    <TodaySection title="Needs attention" titleId="today-attention">
      {groups.length === 0 ? (
        <SectionEmpty>Nothing needs attention today. Deadlines, waiting applications and offers not applied
          to yet show up here.</SectionEmpty>
      ) : groups.map((group) => (
        <div key={group.reason} className="attention-group">
          <div className="attention-group-header">
            <h3>{group.title} <span className="count">{group.items.length}</span></h3>
            <Link to={group.seeAll}>See all</Link>
          </div>
          <ul className="today-list">
            {group.items.map(({ application }) => (
              <li key={application.id} className="today-item">
                <ApplicationLink application={application} />
                <div className="today-item-side">
                  <span className="cue is-warning">{attentionCue(group.reason, application)}</span>
                  {canWrite && group.reason === 'NO_RESPONSE' && (
                    <button
                      type="button"
                      className="button-secondary button-small"
                      disabled={pendingId === application.id}
                      onClick={() => void markGhosted(application)}
                    >
                      Mark as ghosted
                    </button>
                  )}
                  {canWrite && group.reason === 'NOT_APPLIED_YET' && (
                    <button
                      type="button"
                      className="button-secondary button-small"
                      onClick={() => openApply(application)}
                    >
                      Mark as applied
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </TodaySection>
  )
}

function Upcoming({ items }: { items: ApplicationListItem[] }) {
  // Grouped by local calendar day; the API sends them soonest first
  const days = new Map<string, ApplicationListItem[]>()
  for (const item of items) {
    if (!item.nextStepAt) continue
    const day = toIsoDate(new Date(item.nextStepAt))
    days.set(day, [...(days.get(day) ?? []), item])
  }

  return (
    <TodaySection title="Upcoming" titleId="today-upcoming">
      {days.size === 0 ? (
        <SectionEmpty>No steps planned. Set a next step on an application (an interview, a task, a follow-up)
          to see it here.</SectionEmpty>
      ) : [...days.entries()].map(([day, dayItems]) => (
        <div key={day} className="upcoming-day">
          <h3>{formatDayHeading(day)}</h3>
          <ul className="today-list">
            {dayItems.map((item) => (
              <li key={item.id} className="today-item">
                {item.nextStepAt && <time className="upcoming-time" dateTime={item.nextStepAt}>
                  {formatTime(item.nextStepAt)}
                </time>}
                <div>
                  {item.nextStepNote && <p className="upcoming-note">{item.nextStepNote}</p>}
                  <ApplicationLink application={item} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </TodaySection>
  )
}

function InProgress({ counts }: { counts: DashboardResponse['activeByStatus'] }) {
  const total = OPEN_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0)

  return (
    <TodaySection
      title="In progress"
      titleId="today-progress"
      aside={<span className="count" aria-label={`${total} active applications`}>{total}</span>}
    >
      {total === 0 ? (
        <SectionEmpty>No active applications yet.</SectionEmpty>
      ) : (
        <ul className="progress-list">
          {OPEN_STATUSES.map((status) => (
            <li key={status}>
              <Link
                className="progress-item"
                to={`/applications?status=${status}`}
                aria-label={`${statusLabel(status)}: ${counts[status] ?? 0}`}
              >
                <StatusBadge status={status} />
                <span className="count">{counts[status] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </TodaySection>
  )
}

function RecentActivity({ items }: { items: DashboardResponse['recentActivity'] }) {
  return (
    <TodaySection title="Recent activity" titleId="today-activity">
      {items.length === 0 ? (
        <SectionEmpty>Status changes will show up here.</SectionEmpty>
      ) : (
        <ul className="today-list">
          {items.map((item) => (
            <li key={item.entryId} className="today-item activity-item">
              <StatusBadge status={item.status} />
              <ApplicationLink application={{ id: item.applicationId, position: item.position, companyName: item.companyName }} />
              <time dateTime={item.changedAt}>{relativeTime(item.changedAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </TodaySection>
  )
}
