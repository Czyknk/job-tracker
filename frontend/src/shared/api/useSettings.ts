import { useEffect, useState } from 'react'
import { useAuth } from '../../features/auth/useAuth'
import { getSettings, type Settings } from './settingsApi'

// The thresholds change only with a server restart, so one request per page load is enough
let pending: Promise<Settings> | null = null
let loaded: Settings | null = null

/** Forgets the loaded thresholds, so the next component asks the server again. For tests, which each have their own. */
export function resetSettingsCache(): void {
  pending = null
  loaded = null
}

/** The server's UI thresholds; null until they are loaded (or if loading failed). */
export function useSettings(): Settings | null {
  const { accessToken } = useAuth()
  const [settings, setSettings] = useState<Settings | null>(loaded)

  useEffect(() => {
    if (!accessToken || loaded) return
    let active = true
    pending ??= getSettings(accessToken)
      .then((result) => {
        loaded = result
        return result
      })
      .catch((error: unknown) => {
        // Let a later render try again instead of caching the failure
        pending = null
        throw error
      })
    pending
      .then((result) => {
        if (active) setSettings(result)
      })
      // Without thresholds the list simply shows no cues
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [accessToken])

  return settings
}
