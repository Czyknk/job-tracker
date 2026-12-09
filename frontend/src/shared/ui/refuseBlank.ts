const MESSAGE = 'Enter more than spaces.'

/**
 * A ref for a required text field whose value is trimmed before it is sent: the browser then refuses a value of only
 * spaces as it refuses an empty one (required lets spaces through), before the server would. Pass the field's current
 * value; a new callback every render keeps the browser's validity in step with it, whatever changed the value.
 */
export function refuseBlank(value: string) {
  return (input: HTMLInputElement | null) => {
    input?.setCustomValidity(value !== '' && value.trim() === '' ? MESSAGE : '')
  }
}
