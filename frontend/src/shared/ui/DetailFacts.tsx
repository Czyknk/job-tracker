import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import styles from './DetailList.module.css'

export interface DetailFact {
  label: string
  /** Empty (null, undefined or '') facts are not listed but named in one "Not set" line under the list. */
  value: ReactNode
}

/** A label inside a sentence: "Notes" → "notes", but a name with capitals inside ("LinkedIn") stays as it is. */
function inSentence(label: string): string {
  return /[A-Z]/.test(label.slice(1)) ? label : label.charAt(0).toLowerCase() + label.slice(1)
}

/**
 * Labelled facts on a details page (company, contact). Only the facts that are set are listed; the rest are named
 * in one line, as in the application details, with a link to the form when the user can edit.
 */
export function DetailFacts({ facts, editTo }: {
  facts: DetailFact[]
  /** The edit form, for the "Fill in" link; leave out when the user cannot edit. */
  editTo?: string
}) {
  const isEmpty = (value: ReactNode) => value === null || value === undefined || value === ''
  const set = facts.filter((fact) => !isEmpty(fact.value))
  const missing = facts.filter((fact) => isEmpty(fact.value)).map((fact) => inSentence(fact.label))

  return (
    <>
      {set.length > 0 && (
        <dl className={styles.details}>
          {set.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {missing.length > 0 && (
        <p className={styles.missing}>
          Not set: {missing.join(', ')}.{' '}
          {editTo && <Link to={editTo}>Fill in</Link>}
        </p>
      )}
    </>
  )
}
