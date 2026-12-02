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
 * not "//host" or "https://…", so a crafted link cannot send the user to another site.
 */
export function safeReturnTo(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : null
}
