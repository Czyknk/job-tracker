/** Offered directly in the language choice; any other BCP 47 tag can be typed under "Other". */
export const COMMON_SUMMARY_LANGUAGES = ['pl', 'en', 'de', 'es', 'fr', 'uk']

/** Matches app.ai.default-language on the server. */
export const DEFAULT_SUMMARY_LANGUAGE = 'pl'

const STORAGE_KEY = 'job-tracker.summary-language'

// Intl.DisplayNames throws on a malformed tag, and may be missing in very old browsers
const languageNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' })
  } catch {
    return null
  }
})()

/** The English name of a BCP 47 tag ("pl" → "Polish", "pt-BR" → "Brazilian Portuguese"); the tag itself if unknown. */
export function languageName(tag: string): string {
  try {
    return languageNames?.of(tag) ?? tag
  } catch {
    return tag
  }
}

/**
 * The canonical form of a typed language tag ("PT-br" → "pt-BR"), or null when it is malformed or names no known
 * language. The server checks it again.
 */
export function normalizeLanguageTag(input: string): string | null {
  const trimmed = input.trim()
  if (!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(trimmed)) return null
  try {
    const [tag] = Intl.getCanonicalLocales(trimmed)
    // For an unknown language DisplayNames gives the code back instead of a name
    const language = tag.split('-')[0]
    return languageName(language).toLowerCase() === language.toLowerCase() ? null : tag
  } catch {
    return null
  }
}

/** The last language chosen on this device; storage may be unavailable (private mode), then the default. */
export function readSavedSummaryLanguage(): string {
  try {
    return normalizeLanguageTag(localStorage.getItem(STORAGE_KEY) ?? '') ?? DEFAULT_SUMMARY_LANGUAGE
  } catch {
    return DEFAULT_SUMMARY_LANGUAGE
  }
}

export function saveSummaryLanguage(tag: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, tag)
  } catch {
    // Not remembered then; the choice still applies until the page is left
  }
}
