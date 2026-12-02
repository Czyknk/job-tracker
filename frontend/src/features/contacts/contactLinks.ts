/** A tel: link for a number as it was typed: "+48 600-100-200" → "tel:+48600100200" (only digits and "+" kept). */
export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

/** A mailto: link; the address is trimmed so a stray space does not break it. */
export function emailHref(email: string): string {
  return `mailto:${email.trim()}`
}
