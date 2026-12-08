import { describe, expect, it } from 'vitest'
import { formatSalary } from './salary'

describe('formatSalary', () => {
  it('writes a full range in one line', () => {
    expect(formatSalary({ min: 12000, max: 15000, currency: 'PLN', period: 'MONTH', basis: 'GROSS' }))
      .toBe('12,000–15,000 PLN per month · gross')
  })

  it('writes one amount when both bounds are equal', () => {
    expect(formatSalary({ min: 150, max: 150, currency: 'PLN', period: 'HOUR', basis: 'NET' }))
      .toBe('150 PLN per hour · net')
  })

  it('reads a single bound as "from" or "up to"', () => {
    expect(formatSalary({ min: 12000, currency: 'EUR' })).toBe('from 12,000 EUR')
    expect(formatSalary({ max: 15000, currency: 'EUR' })).toBe('up to 15,000 EUR')
  })

  it('keeps a bound of 0, which is a value, not a missing one', () => {
    expect(formatSalary({ min: 0, max: 100 })).toBe('0–100')
  })

  it('keeps up to two decimals', () => {
    expect(formatSalary({ min: 99.5, max: 120.256 })).toBe('99.5–120.26')
  })

  it('shows the details alone when the amounts are unknown', () => {
    expect(formatSalary({ period: 'MONTH', basis: 'GROSS' })).toBe('per month · gross')
    expect(formatSalary({ basis: 'NET' })).toBe('net')
  })

  it('leaves out the currency when there is none', () => {
    expect(formatSalary({ min: 10000, max: 12000, period: 'MONTH' })).toBe('10,000–12,000 per month')
  })

  it('is null when nothing is known', () => {
    expect(formatSalary(null)).toBeNull()
    expect(formatSalary(undefined)).toBeNull()
    expect(formatSalary({})).toBeNull()
    expect(formatSalary({ min: null, max: null, currency: null, period: null, basis: null })).toBeNull()
  })
})
