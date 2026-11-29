import { useId, useState } from 'react'
import styles from './SummariesSection.module.css'
import { COMMON_SUMMARY_LANGUAGES, languageName, normalizeLanguageTag } from './summaryLanguages'

const OTHER = 'other'

interface SummaryLanguagePickerProps {
  value: string
  /** A valid tag, or null while the typed code is not one (Generate waits for a valid one). */
  onChange: (tag: string | null) => void
  disabled: boolean
}

/** The common languages by name, plus "Other…" with a field for any BCP 47 code. */
export function SummaryLanguagePicker({ value, onChange, disabled }: SummaryLanguagePickerProps) {
  const id = useId()
  const [other, setOther] = useState(!COMMON_SUMMARY_LANGUAGES.includes(value))
  const [code, setCode] = useState(other ? value : '')
  const invalid = other && normalizeLanguageTag(code) === null

  function selectLanguage(choice: string) {
    if (choice === OTHER) {
      setOther(true)
      onChange(normalizeLanguageTag(code))
    } else {
      setOther(false)
      onChange(choice)
    }
  }

  function typeCode(typed: string) {
    setCode(typed)
    onChange(normalizeLanguageTag(typed))
  }

  return (
    <div className={styles.language}>
      <label htmlFor={`${id}-language`}>Language</label>
      <select
        id={`${id}-language`}
        value={other ? OTHER : value}
        onChange={(event) => selectLanguage(event.target.value)}
        disabled={disabled}
      >
        {COMMON_SUMMARY_LANGUAGES.map((tag) => (
          <option key={tag} value={tag}>{languageName(tag)}</option>
        ))}
        <option value={OTHER}>Other…</option>
      </select>
      {other && (
        <>
          <input
            id={`${id}-code`}
            className={styles.code}
            value={code}
            onChange={(event) => typeCode(event.target.value)}
            placeholder="e.g. it, pt-BR"
            aria-label="Language code"
            aria-invalid={code !== '' && invalid}
            aria-describedby={`${id}-hint`}
            maxLength={35}
            disabled={disabled}
          />
          <span id={`${id}-hint`} className={styles.codeHint} aria-live="polite">
            {code === '' ? 'Type a language code' : invalid ? 'Unknown language code' : languageName(code)}
          </span>
        </>
      )}
    </div>
  )
}
