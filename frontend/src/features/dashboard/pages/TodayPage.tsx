import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { problemMessage } from '../../../shared/api/http'
import { formatDayHeading, formatLongDate, formatTime, relativeTime, toIsoDate } from '../../../shared/dates'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { OPEN_STATUSES, STATUS_META, statusLabel } from '../../../shared/status/status'
import { StatusBadge } from '../../../shared/status/StatusBadge'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { useToast } from '../../../shared/ui/useToast'
import { changeApplicationStatus, deleteHistoryEntry } from '../../applications/applicationApi'
import type { ApplicationListItem } from '../../applications/applicationTypes'
import type { DetailsNavigationState } from '../../applications/navigationState'
import { useAuth } from '../../auth/useAuth'
import { getDashboard } from '../dashboardApi'
import type { AttentionReason, DashboardResponse } from '../dashboardTypes'
import { attentionCue } from '../todayCues'
import styles from './TodayPage.module.css'

// Short lists, so the page is the only thing that scrolls (a list scrolling inside a panel catches the mouse wheel)
const ATTENTION_VISIBLE = 3
const ACTIVITY_VISIBLE = 5

/** The attention groups in the order the API sends them, with the list view that shows all of them. */
const ATTENTION_GROUPS: { reason: AttentionReason, title: string, seeAll: string }[] = [
  { reason: 'DEADLINE_SOON', title: 'Deadline soon', seeAll: '/applications?cue=deadline&sort=deadline' },
  { reason: 'NO_RESPONSE', title: 'No response', seeAll: '/applications?cue=stale' },
  { reason: 'NOT_APPLIED_YET', title: 'Not applied yet', seeAll: '/applications?status=FOUND&sort=found' },
]

/**
 * Which of the two desktop columns is shorter, so Recent activity can fill the space under it instead of leaving a
 * gap there. CSS cannot place an item by the height of other items, so a ResizeObserver measures them: their own
 * content, since the grid aligns items to the top. Moving Recent activity changes neither height, so the choice does
 * not flip back and forth. On a phone the grid has one column and the CSS ignores the answer.
 */
function useShorterColumn(
  attention: RefObject<HTMLElement | null>,
  upcoming: RefObject<HTMLElement | null>,
  ready: boolean,
): 'attention' | 'upcoming' {
  const [shorter, setShorter] = useState<'attention' | 'upcoming'>('attention')

  // Before paint, so the first frame already has Recent activity in its place
  useLayoutEffect(() => {
    const left = attention.current
    const right = upcoming.current
    if (!ready || !left || !right) return
    const update = () => setShorter(right.offsetHeight < left.offsetHeight ? 'upcoming' : 'attention')
    update()
    const observer = new ResizeObserver(update)
    // The border box is what offsetHeight measures (the default content box would miss a change of padding)
    observer.observe(left, { box: 'border-box' })
    observer.observe(right, { box: 'border-box' })
    return () => observer.disconnect()
  }, [attention, upcoming, ready])

  return shorter
}

export function TodayPage() {
  const { accessToken, canWrite } = useAuth()
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  // Read once: the heading stays put while the page is open
  const [today] = useState(() => new Date())
  const attentionRef = useRef<HTMLDivElement>(null)
  const upcomingRef = useRef<HTMLDivElement>(null)
  const activityUnder = useShorterColumn(attentionRef, upcomingRef, dashboard !== null)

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
    <div className={styles.today}>
      <PageHeader title="Today" description={formatLongDate(today)} />

      {error ? (
        <section className={styles.panel}><ErrorState message={error} onRetry={retry} /></section>
      ) : dashboard === null ? (
        <section className={styles.panel}><LoadingState label="Loading the overview" rows={4} /></section>
      ) : (
        <>
          <Pipeline counts={dashboard.activeByStatus} />
          {/* What to do comes first: on a phone in this order; on a desktop Upcoming moves up beside Needs attention,
              and Recent activity goes under whichever of the two is shorter */}
          <div className={styles.grid} data-activity={activityUnder}>
            <div className={styles.attention} ref={attentionRef}>
              <NeedsAttention dashboard={dashboard} canWrite={canWrite} onChanged={refresh} />
            </div>
            <div className={styles.upcoming} ref={upcomingRef}>
              <Upcoming items={dashboard.upcoming} />
            </div>
            <div className={styles.activityArea}>
              <RecentActivity items={dashboard.recentActivity} />
            </div>
          </div>
        </>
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
    <section className={styles.panel} aria-labelledby={titleId}>
      <div className={styles.sectionHeader}>
        <h2 id={titleId}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function SectionEmpty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

function ApplicationLink({ application }: { application: Pick<ApplicationListItem, 'id' | 'position' | 'companyName'> }) {
  return (
    <Link className={styles.title} to={`/applications/${application.id}`}>
      <strong>{application.position}</strong>
      <span>{application.companyName}</span>
    </Link>
  )
}

/**
 * Every open application, as one bar split by status and coloured by phase, with the counts below it as links to
 * the list. The bar is a picture of the legend, so screen readers get the legend only.
 */
function Pipeline({ counts }: { counts: DashboardResponse['activeByStatus'] }) {
  const statuses = OPEN_STATUSES.filter((status) => (counts[status] ?? 0) > 0)
  const total = statuses.reduce((sum, status) => sum + counts[status], 0)

  return (
    <TodaySection
      title="Pipeline"
      titleId="today-pipeline"
      aside={<span className={styles.total}>{total} active</span>}
    >
      {total === 0 ? (
        <SectionEmpty>No active applications yet. Add one with New application.</SectionEmpty>
      ) : (
        <>
          <div className={styles.bar} aria-hidden="true">
            {statuses.map((status) => (
              <span
                key={status}
                className={styles.segment}
                data-status-color={STATUS_META[status].color}
                style={{ flexGrow: counts[status] }}
              />
            ))}
          </div>
          <ul className={styles.legend}>
            {statuses.map((status) => (
              <li key={status}>
                <Link
                  className={styles.legendItem}
                  to={`/applications?status=${status}`}
                  aria-label={`${statusLabel(status)}: ${counts[status]}`}
                >
                  <StatusBadge status={status} />
                  <span className={styles.count}>{counts[status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </TodaySection>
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
        <div key={group.reason} className={styles.group}>
          <div className={styles.groupHeader}>
            <h3>{group.title} <span className={styles.count}>{group.items.length}</span></h3>
            <Link to={group.seeAll}>See all</Link>
          </div>
          <ul className={styles.list}>
            {group.items.slice(0, ATTENTION_VISIBLE).map(({ application }) => (
              <li key={application.id} className={styles.row}>
                <ApplicationLink application={application} />
                <div className={styles.side}>
                  <span className={styles.cue}>{attentionCue(group.reason, application)}</span>
                  {canWrite && group.reason === 'NO_RESPONSE' && (
                    <button
                      type="button"
                      className={`button-secondary ${styles.smallButton}`}
                      disabled={pendingId === application.id}
                      onClick={() => void markGhosted(application)}
                    >
                      Mark as ghosted
                    </button>
                  )}
                  {canWrite && (group.reason === 'NOT_APPLIED_YET' || group.reason === 'DEADLINE_SOON') && (
                    <button
                      type="button"
                      className={`button-secondary ${styles.smallButton}`}
                      onClick={() => openApply(application)}
                    >
                      Mark as applied
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {group.items.length > ATTENTION_VISIBLE && (
            <Link className={styles.more} to={group.seeAll}>
              {group.items.length - ATTENTION_VISIBLE} more in the list
            </Link>
          )}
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
        <div key={day} className={styles.group}>
          <h3>{formatDayHeading(day)}</h3>
          <ul className={styles.list}>
            {dayItems.map((item) => (
              <li key={item.id} className={`${styles.row} ${styles.upcomingRow}`}>
                {item.nextStepAt && <time className={styles.time} dateTime={item.nextStepAt}>
                  {formatTime(item.nextStepAt)}
                </time>}
                <div>
                  {item.nextStepNote && <p className={styles.note}>{item.nextStepNote}</p>}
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

function RecentActivity({ items }: { items: DashboardResponse['recentActivity'] }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? items : items.slice(0, ACTIVITY_VISIBLE)

  return (
    <TodaySection title="Recent activity" titleId="today-activity">
      {items.length === 0 ? (
        <SectionEmpty>Status changes will show up here.</SectionEmpty>
      ) : (
        <ul className={`${styles.list} ${styles.activityList}`}>
          {visible.map((item) => (
            <li key={item.entryId} className={styles.activity}>
              <Link className={styles.activityTitle} to={`/applications/${item.applicationId}`}>
                {item.position}
              </Link>
              <span className={styles.activityStatus}><StatusBadge status={item.status} /></span>
              <span className={styles.activityCompany}>{item.companyName}</span>
              <time className={styles.activityTime} dateTime={item.changedAt}>{relativeTime(item.changedAt)}</time>
            </li>
          ))}
        </ul>
      )}
      {items.length > ACTIVITY_VISIBLE && (
        <button type="button" className={`button-link ${styles.more}`} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : `Show ${items.length - ACTIVITY_VISIBLE} more`}
        </button>
      )}
    </TodaySection>
  )
}
