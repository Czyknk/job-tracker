import { useId } from 'react'
import { useThemePreference, type ThemePreference } from './theme'
import styles from './ThemeSwitch.module.css'

const OPTIONS: { value: ThemePreference, label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** The theme on this device: as the system, or always light or dark. Native radios, so arrow keys work. */
export function ThemeSwitch() {
  const name = useId()
  const [preference, setPreference] = useThemePreference()

  return (
    <fieldset className={styles.switch}>
      <legend className="visually-hidden">Theme</legend>
      {OPTIONS.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={preference === option.value}
            onChange={() => setPreference(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
