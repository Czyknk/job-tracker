import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { QuickAddProvider } from '../../features/applications/quickAdd/QuickAddProvider'
import { useQuickAdd } from '../../features/applications/quickAdd/useQuickAdd'
import { IS_STATIC_DEMO, resetDemoData } from '../../demo/demoMode'
import { useAuth } from '../../features/auth/useAuth'
import { SHELL_LABELS } from '../labels'
import { ConfirmProvider } from '../ui/ConfirmProvider'
import { ToastProvider } from '../ui/ToastProvider'
import styles from './AppShell.module.css'
import { NavIcon } from './NavIcon'
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from './navigation'

/**
 * Layout of every signed-in page. Desktop (>= 900px): a sidebar with all sections. Mobile: a bottom bar with the
 * primary sections, a "+" for a new application and "More" for the rest. Both are rendered; CSS shows one.
 */
export function AppShell() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <QuickAddProvider>
          <ShellLayout />
        </QuickAddProvider>
      </ConfirmProvider>
    </ToastProvider>
  )
}

function ShellLayout() {
  const { canWrite, isDemo, user, logout } = useAuth()
  const signOut = () => void logout()
  const { openQuickAdd } = useQuickAdd()

  return (
    <>
      <div className={styles.shell}>
        <a className={styles.skipLink} href="#main-content">{SHELL_LABELS.skipToContent}</a>

        <aside className={styles.sidebar}>
          <Link className={styles.brand} to="/">{SHELL_LABELS.appName}</Link>
          {canWrite && (
            <button type="button" className={`button-primary ${styles.newButton}`} onClick={openQuickAdd}>
              <NavIcon name="plus" />
              {SHELL_LABELS.newApplication}
            </button>
          )}
          <nav aria-label={SHELL_LABELS.mainNavigation}>
            <ul className={styles.nav}>
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
                <li key={item.to}><ShellNavLink item={item} className={styles.link} /></li>
              ))}
            </ul>
          </nav>
          <div className={styles.account}>
            {user?.email && <p className={styles.user}>{user.email}</p>}
            <SignOutButton className={styles.link} onSignOut={signOut} />
          </div>
        </aside>

        <div>
          {isDemo && <p className={styles.banner} role="note">{SHELL_LABELS.demoBanner}</p>}
          {IS_STATIC_DEMO && (
            <p className={styles.banner} role="note">
              {SHELL_LABELS.staticDemoBanner}{' '}
              <button type="button" className={styles.bannerAction} onClick={resetDemoData}>
                {SHELL_LABELS.resetDemo}
              </button>
            </p>
          )}
          <main id="main-content" className={styles.main} tabIndex={-1}>
            <Outlet />
          </main>
        </div>

        <BottomBar canWrite={canWrite} onAdd={openQuickAdd} onSignOut={signOut} />
      </div>
    </>
  )
}

function ShellNavLink({ item, className, onClick }: { item: NavItem, className: string, onClick?: () => void }) {
  return (
    <NavLink
      className={({ isActive }) => (isActive ? `${className} ${styles.active}` : className)}
      to={item.to}
      end={item.end}
      onClick={onClick}
    >
      <NavIcon name={item.icon} />
      <span>{item.label}</span>
    </NavLink>
  )
}

/** Ends the session; ProtectedRoute then shows the sign-in page. Styled like a navigation link. */
function SignOutButton({ className, onSignOut }: { className: string, onSignOut: () => void }) {
  return (
    <button type="button" className={`${className} ${styles.signOut}`} onClick={onSignOut}>
      <NavIcon name="signOut" />
      <span>{SHELL_LABELS.signOut}</span>
    </button>
  )
}

function BottomBar({ canWrite, onAdd, onSignOut }: { canWrite: boolean, onAdd: () => void, onSignOut: () => void }) {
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
    <nav className={styles.bottomBar} aria-label={SHELL_LABELS.mainNavigation}>
      <ShellNavLink item={first} className={styles.bottomLink} />
      <ShellNavLink item={second} className={styles.bottomLink} />
      {canWrite && (
        <button type="button" className={styles.add} onClick={onAdd} aria-label={SHELL_LABELS.newApplication}>
          <NavIcon name="plus" />
        </button>
      )}
      <ShellNavLink item={third} className={styles.bottomLink} />

      <div className={styles.more} ref={containerRef}>
        <button
          ref={buttonRef}
          type="button"
          className={moreActive ? `${styles.bottomLink} ${styles.active}` : styles.bottomLink}
          aria-expanded={moreOpen}
          aria-controls={menuId}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <NavIcon name="more" />
          <span>{SHELL_LABELS.more}</span>
        </button>
        <ul id={menuId} className={styles.moreMenu} hidden={!moreOpen}>
          {SECONDARY_NAV.map((item) => (
            <li key={item.to}>
              <ShellNavLink item={item} className={styles.link} onClick={() => setMoreOpen(false)} />
            </li>
          ))}
          <li className={styles.menuSeparator}>
            <SignOutButton className={styles.link} onSignOut={onSignOut} />
          </li>
        </ul>
      </div>
    </nav>
  )
}
