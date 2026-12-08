import { describe, expect, it, vi } from 'vitest'
import {
  COMMON_SUMMARY_LANGUAGES,
  DEFAULT_SUMMARY_LANGUAGE,
  languageName,
  normalizeLanguageTag,
  readSavedSummaryLanguage,
  saveSummaryLanguage,
} from './summaryLanguages'

describe('languageName', () => {
  it('names a tag in English', () => {
    expect(languageName('pl')).toBe('Polish')
    expect(languageName('pt-BR')).toBe('Brazilian Portuguese')
  })

  it('gives a malformed tag back instead of failing', () => {
    expect(languageName('not a tag')).toBe('not a tag')
  })

  it('has a name for every language offered directly', () => {
    for (const tag of COMMON_SUMMARY_LANGUAGES) {
      expect(languageName(tag), tag).not.toBe(tag)
    }
  })
})

describe('normalizeLanguageTag', () => {
  it.each([
    ['pl', 'pl'],
    [' en ', 'en'],
    ['PT-br', 'pt-BR'],
    ['zh-hant-tw', 'zh-Hant-TW'],
  ])('accepts %j as %j', (input, tag) => {
    expect(normalizeLanguageTag(input)).toBe(tag)
  })

  it.each([
    ['', 'empty'],
    ['p', 'too short'],
    ['polish', 'a name, not a tag'],
    ['pl_PL', 'an underscore'],
    ['pl-', 'a trailing hyphen'],
    ['qq', 'no known language'],
    ['en-toolongsubtag', 'a subtag over 8 characters'],
  ])('rejects %j (%s)', (input) => {
    expect(normalizeLanguageTag(input)).toBeNull()
  })
})

describe('the saved language', () => {
  it('is the default until one is saved', () => {
    expect(readSavedSummaryLanguage()).toBe(DEFAULT_SUMMARY_LANGUAGE)
  })

  it('is read back after saving, normalized', () => {
    saveSummaryLanguage('PT-br')
    expect(readSavedSummaryLanguage()).toBe('pt-BR')
  })

  it('falls back to the default when the stored value is not a language', () => {
    saveSummaryLanguage('qq')
    expect(readSavedSummaryLanguage()).toBe(DEFAULT_SUMMARY_LANGUAGE)
  })

  it('works without storage, as in some private windows', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    expect(() => saveSummaryLanguage('en')).not.toThrow()
    expect(readSavedSummaryLanguage()).toBe(DEFAULT_SUMMARY_LANGUAGE)
  })
})
