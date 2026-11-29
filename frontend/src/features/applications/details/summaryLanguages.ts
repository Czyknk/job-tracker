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
