import { describe, expect, it } from 'vitest'
import { emailHref, phoneHref } from './contactLinks'

describe('contact links', () => {
  it('keeps only digits and "+" in a tel: link', () => {
    expect(phoneHref('+48 600-100-200')).toBe('tel:+48600100200')
    expect(phoneHref('(22) 123 45 67 ext. 9')).toBe('tel:2212345679')
  })

  it('trims an e-mail address in a mailto: link', () => {
    expect(emailHref('  anna@example.com ')).toBe('mailto:anna@example.com')
  })
})
