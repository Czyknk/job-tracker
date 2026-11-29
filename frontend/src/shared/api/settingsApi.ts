import { apiFetch } from './http'
import type { Schemas } from './schemas'

/** Server-side thresholds for the UI cues ("no response", "deadline soon"). */
export type Settings = Schemas['SettingsResponse']

export function getSettings(accessToken: string): Promise<Settings> {
  return apiFetch<Settings>('/settings', {}, accessToken)
}
