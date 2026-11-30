import { SHELL_LABELS } from '../labels'
import type { NavIconName } from './NavIcon'

export interface NavItem {
  to: string
  label: string
  icon: NavIconName
  /** Active only on this exact path (for "/"), not on every path below it. */
  end?: boolean
}

/** Always visible: in the sidebar and directly in the mobile bottom bar. */
export const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: SHELL_LABELS.today, icon: 'today', end: true },
  { to: '/applications', label: SHELL_LABELS.applications, icon: 'applications' },
  { to: '/documents', label: SHELL_LABELS.documents, icon: 'documents' },
]

/** In the sidebar, and behind "More" on mobile. */
export const SECONDARY_NAV: NavItem[] = [
  { to: '/companies', label: SHELL_LABELS.companies, icon: 'companies' },
  { to: '/contacts', label: SHELL_LABELS.contacts, icon: 'contacts' },
  { to: '/settings', label: SHELL_LABELS.settings, icon: 'settings' },
]
