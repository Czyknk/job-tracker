import { SALARY_BASIS_LABELS, SALARY_PERIOD_LABELS } from '../../shared/labels'
import type { SalaryRangeDto } from './applicationTypes'

const amountFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })

/**
 * A salary range in one line: "12,000–15,000 PLN per month · gross". A single bound reads "from 12,000 PLN" or
 * "up to 15,000 PLN"; null when nothing is known.
 */
export function formatSalary(salary: SalaryRangeDto | null | undefined): string | null {
  if (!salary) return null
  const { min, max, currency, period, basis } = salary
  const unit = currency ? ` ${currency}` : ''

  let range: string | null = null
  if (min != null && max != null) {
    range = min === max ? `${amountFormat.format(min)}${unit}` : `${amountFormat.format(min)}–${amountFormat.format(max)}${unit}`
  } else if (min != null) {
    range = `from ${amountFormat.format(min)}${unit}`
  } else if (max != null) {
    range = `up to ${amountFormat.format(max)}${unit}`
  }

  const details = [period ? SALARY_PERIOD_LABELS[period] : null, basis ? SALARY_BASIS_LABELS[basis] : null]
  const head = [range, details[0]].filter(Boolean).join(' ')
  const parts = [head, details[1]].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : null
}
