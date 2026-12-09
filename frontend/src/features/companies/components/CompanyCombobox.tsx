import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import type { FieldAria } from '../../../shared/ui/FormField'
import { useAuth } from '../../auth/useAuth'
import { lookupCompanies } from '../companyApi'
import type { CompanyOption } from '../companyTypes'
import styles from './CompanyCombobox.module.css'

/** The chosen company: an existing one (id) or a new name the server will create (id null). */
export interface CompanyChoice {
  id: number | null
  name: string
}

interface CompanyComboboxProps {
  label: string
  value: CompanyChoice | null
  onChange: (value: CompanyChoice | null) => void
  required?: boolean
  autoFocus?: boolean
  /** Offer typed names as new companies (creating an application). Off: only existing ones (editing). */
  allowCreate?: boolean
  disabled?: boolean
  /** A message about the field shown by the caller (FormField's aria): marks the input and describes it. */
  aria?: FieldAria
}

/** Typing pauses this long before the server is asked. */
const LOOKUP_DELAY_MS = 250

function sameName(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'accent' }) === 0
}

/**
 * Company autocomplete following the ARIA combobox pattern: the list opens on typing, a click or the down arrow;
 * focus stays in the input, arrow keys move through the suggestions (announced via aria-activedescendant), Enter
 * picks one, Escape closes the list. A name that matches no company is offered as "Create" and reported with id null.
 */
export function CompanyCombobox({
  label,
  value,
  onChange,
  required,
  autoFocus,
  allowCreate = true,
  disabled,
  aria,
}: CompanyComboboxProps) {
  const { accessToken } = useAuth()
  const baseId = useId()
  const listId = `${baseId}-list`
  const hintId = `${baseId}-hint`
  const [text, setText] = useState(value?.name ?? '')
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<CompanyOption[]>([])
  const [activeIndex, setActiveIndex] = useState(-1)

  useEffect(() => {
    if (!accessToken || !open) return
    let active = true
    const timer = window.setTimeout(() => {
      lookupCompanies(text, accessToken)
        .then((result) => {
          if (active) setOptions(result)
        })
        // Without suggestions the user can still type a name; it is created if it does not exist
        .catch(() => undefined)
    }, LOOKUP_DELAY_MS)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [accessToken, open, text])

  const exactMatch = options.find((option) => sameName(option.name, text))
  const offerCreate = allowCreate && text.trim() !== '' && !exactMatch
  // The rows of the list: the suggestions, then "Create" when nothing matches exactly
  const rows: CompanyChoice[] = [
    ...options.map((option) => ({ id: option.id, name: option.name })),
    ...(offerCreate ? [{ id: null, name: text.trim() }] : []),
  ]

  // An exact match typed by hand still counts as that company, so the hint does not promise a new one
  useEffect(() => {
    if (exactMatch && (value === null || value.id === null) && sameName(text, exactMatch.name)) {
      onChange({ id: exactMatch.id, name: exactMatch.name })
    }
  }, [exactMatch, onChange, text, value])

  function choose(choice: CompanyChoice) {
    setText(choice.name)
    setOpen(false)
    setActiveIndex(-1)
    onChange(choice)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      if (rows.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((current) => (current + step + rows.length) % rows.length)
    } else if (event.key === 'Enter' && open && activeIndex >= 0 && rows[activeIndex]) {
      // Picks the highlighted row instead of submitting the form
      event.preventDefault()
      choose(rows[activeIndex])
    } else if (event.key === 'Escape' && open) {
      // Closes only the list, not a dialog around it
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  const activeId = open && activeIndex >= 0 ? `${baseId}-option-${activeIndex}` : undefined
  const isNew = value !== null && value.id === null && value.name !== ''
  const describedBy = [aria?.['aria-describedby'], isNew && hintId].filter(Boolean).join(' ')

  return (
    <div className={styles.combobox}>
      <label>
        {label}
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-describedby={describedBy || undefined}
          aria-invalid={aria?.['aria-invalid']}
          value={text}
          required={required}
          autoFocus={autoFocus}
          disabled={disabled}
          autoComplete="off"
          maxLength={255}
          placeholder="Start typing a company name"
          onChange={(event) => {
            const next = event.target.value
            setText(next)
            setOpen(true)
            setActiveIndex(-1)
            // Until a suggestion is picked, the typed name is a new company (the server reuses an existing one);
            // without allowCreate there is no company until one is picked
            onChange(allowCreate && next.trim() ? { id: null, name: next.trim() } : null)
          }}
          // Not on focus: the dialog focuses this field when it opens, and the whole list would then cover the
          // fields below before anything is typed. A click or the down arrow shows the list without typing.
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            setActiveIndex(-1)
          }}
          onKeyDown={handleKeyDown}
        />
      </label>

      {open && rows.length > 0 && (
        <ul id={listId} role="listbox" className={styles.list} aria-label={`${label} suggestions`}>
          {rows.map((row, index) => (
            <li
              key={row.id ?? 'create'}
              id={`${baseId}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={row.id === null ? `${styles.option} ${styles.create}` : styles.option}
              // mousedown would blur the input first and close the list before the click lands
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(row)}
            >
              {row.id === null ? <>Create <strong>“{row.name}”</strong></> : row.name}
            </li>
          ))}
        </ul>
      )}

      {isNew && !open && (
        <p id={hintId} className={`field-hint ${styles.hint}`}>New company “{value.name}” will be created.</p>
      )}
    </div>
  )
}
