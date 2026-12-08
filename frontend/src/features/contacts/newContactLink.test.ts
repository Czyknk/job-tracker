import { describe, expect, it } from 'vitest'
import { newContactLink, safeReturnTo } from './newContactLink'

describe('newContactLink', () => {
  it('opens the contact form for the company, with the page to come back to', () => {
    const link = new URL(newContactLink(7, '/applications/18?tab=people'), 'http://localhost')
    expect(link.pathname).toBe('/contacts/new')
    expect(link.searchParams.get('company')).toBe('7')
    expect(link.searchParams.get('returnTo')).toBe('/applications/18?tab=people')
  })

  it('makes a returnTo that safeReturnTo accepts again', () => {
    const link = new URL(newContactLink(7, '/companies/7#contacts'), 'http://localhost')
    expect(safeReturnTo(link.searchParams.get('returnTo'), 'http://localhost')).toBe('/companies/7#contacts')
  })
})

describe('safeReturnTo', () => {
  const ORIGIN = 'https://jobs.example.com'

  it.each([
    ['/applications/18', '/applications/18'],
    ['/companies/3?tab=x#contacts', '/companies/3?tab=x#contacts'],
    ['/', '/'],
    ['/applications/../contacts', '/contacts'],
  ])('keeps the path inside the app %j as %j', (value, path) => {
    expect(safeReturnTo(value, ORIGIN)).toBe(path)
  })

  it.each([
    ['//evil.example', 'a protocol-relative address'],
    ['/\\evil.example', 'a backslash, which URL parsing turns into "/"'],
    ['/\t/evil.example', 'a tab, which URL parsing drops'],
    ['/\n/evil.example', 'a newline, which URL parsing drops'],
    ['https://evil.example/applications', 'an absolute address'],
    ['javascript:alert(1)', 'a script URL'],
    ['applications/18', 'a relative path'],
    ['', 'an empty value'],
  ])('rejects %j (%s)', (value) => {
    expect(safeReturnTo(value, ORIGIN)).toBeNull()
  })

  it('rejects a missing parameter', () => {
    expect(safeReturnTo(null, ORIGIN)).toBeNull()
  })

  it('uses the page origin by default', () => {
    expect(safeReturnTo('/applications/1')).toBe('/applications/1')
    expect(safeReturnTo('/\\evil.example')).toBeNull()
  })
})
