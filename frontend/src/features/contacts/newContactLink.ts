/**
 * The "Add contact" link for a company: the form opens with the company chosen and, after saving or cancelling,
 * goes back to the page it was opened from (an application, the company).
 */
export function newContactLink(companyId: number, returnTo: string): string {
  const params = new URLSearchParams({ company: String(companyId), returnTo })
  return `/contacts/new?${params.toString()}`
}

/**
 * The page to go back to, from the returnTo parameter. Only a path inside the app counts ("/applications/18"):
 * not "//host", "/\host" or "https://…", so a crafted link cannot send the user to another site.
 *
 * The value is parsed the way the browser will parse it: URL parsing turns "\" into "/" and drops tabs and
 * newlines, so prefix checks alone miss "/\host" and "/\t/host". The result is the normalized same-origin path.
 */
export function safeReturnTo(value: string | null, origin = window.location.origin): string | null {
  if (!value?.startsWith('/')) return null
  let url: URL
  try {
    url = new URL(value, origin)
  } catch {
    return null
  }
  return url.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null
}
