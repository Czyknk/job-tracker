import { describe, expect, it } from 'vitest'
import { displayVersion } from './appVersion'

describe('the version Settings shows', () => {
  it('is a release tag in full, pre-releases and two-digit parts included', () => {
    expect(displayVersion('v0.1.0')).toBe('v0.1.0')
    expect(displayVersion('v0.1.0-rc.1')).toBe('v0.1.0-rc.1')
    expect(displayVersion('v0.10.12')).toBe('v0.10.12')
  })

  it('is a commit shortened to 7 characters', () => {
    expect(displayVersion('26f7701c2b0a4e5f9d8e7c6b5a4f3e2d1c0b9a87')).toBe('26f7701')
    expect(displayVersion('26f7701')).toBe('26f7701')
  })

  it('is none for a development build', () => {
    expect(displayVersion(undefined)).toBeUndefined()
    expect(displayVersion('')).toBeUndefined()
  })
})
