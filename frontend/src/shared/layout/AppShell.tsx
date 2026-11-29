import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import { SHELL_LABELS } from '../labels'
import { ToastProvider } from '../ui/ToastProvider'
import { NavIcon } from './NavIcon'
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from './navigation'

/**
 * Layout of every signed-in page. Desktop (>= 900px): a sidebar with all sections. Mobile: a bottom bar with the
 * primary sections, a "+" for a new application and "More" for the rest. Both are rendered; CSS shows one.
 */
export function AppShell() {
  const { canWrite, isDemo, user } = useAuth()

  return (
    <ToastProvider>
      <div className="shell">
        <a className="skip-link" href="#main-content">{SHELL_LABELS.skipToContent}</a>

        <aside className="shell-sidebar">
          <Link className="shell-brand" to="/">{SHELL_LABELS.appName}</Link>
          {canWrite && (
            <Link className="button-primary shell-new" to="/applications/new">
              <NavIcon name="plus" />
              {SHELL_LABELS.newApplication}
            </Link>
          )}
          <nav aria-label={SHELL_LABELS.mainNavigation}>
            <ul className="sidebar-nav">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
                <li key={item.to}><ShellNavLink item={item} className="sidebar-link" /></li>
              ))}
            </ul>
          </nav>
          {user?.email && <p className="shell-user">{user.email}</p>}
        </aside>

        <div className="shell-body">
          {isDemo && <p className="demo-banner" role="note">{SHELL_LABELS.demoBanner}</p>}
          <main id="main-content" className="shell-main" tabIndex={-1}>
            <Outlet />
          </main>
        </div>

        <BottomBar canWrite={canWrite} />
      </div>
    </ToastProvider>
  )
}

function ShellNavLink({ item, className, onClick }: { item: NavItem, className: string, onClick?: () => void }) {
  return (
    <NavLink className={className} to={item.to} end={item.end} onClick={onClick}>
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
    </NavLink>
  )
}

function BottomBar({ canWrite }: { canWrite: boolean }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const moreActive = SECONDARY_NAV.some((item) => pathname.startsWith(item.to))

  // Close the menu on Escape (focus goes back to the button) or on a press anywhere outside it
  useEffect(() => {
    if (!moreOpen) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMoreOpen(false)
        buttonRef.current?.focus()
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setMoreOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [moreOpen])

  const [first, second, third] = PRIMARY_NAV

  return (
    <nav className="bottom-bar" aria-label={SHELL_LABELS.mainNavigation}>
      <ShellNavLink item={first} className="bottom-link" />
      <ShellNavLink item={second} className="bottom-link" />
      {canWrite && (
        <Link className="bottom-add" to="/applications/new" aria-label={SHELL_LABELS.newApplication}>
          <NavIcon name="plus" />
        </Link>
      )}
      <ShellNavLink item={third} className="bottom-link" />

      <div className="bottom-more" ref={containerRef}>
        <button
          ref={buttonRef}
          type="button"
          className={`bottom-link${moreActive ? ' active' : ''}`}
          aria-expanded={moreOpen}
          aria-controls={menuId}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <NavIcon name="more" />
          <span>{SHELL_LABELS.more}</span>
        </button>
        <ul id={menuId} className="more-menu" hidden={!moreOpen}>
          {SECONDARY_NAV.map((item) => (
            <li key={item.to}>
              <ShellNavLink item={item} className="more-link" onClick={() => setMoreOpen(false)} />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
