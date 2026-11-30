import { useState } from 'react'

/** "system" follows the operating system setting; "light" and "dark" pin a theme on this device. */
export type ThemePreference = 'system' | 'light' | 'dark'

/** Also read by the inline script in index.html, which applies the theme before the first paint. */
const STORAGE_KEY = 'job-tracker:theme'

export function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

/** data-theme on <html> pins color-scheme (styles/tokens.css); without it the system setting wins. */
function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', preference)
}

export function useThemePreference(): [ThemePreference, (preference: ThemePreference) => void] {
  const [preference, setPreference] = useState(readThemePreference)

  function change(next: ThemePreference) {
    setPreference(next)
    applyTheme(next)
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not remembered: the choice still applies until the page is reloaded
    }
  }

  return [preference, change]
}
