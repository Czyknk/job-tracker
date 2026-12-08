import { describe, expect, it } from 'vitest'

// Checks of the test environment itself: if one of these fails, other failures may come from the setup, not the app

describe('time zone', () => {
  it('is Europe/Warsaw, with summer time', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Warsaw')
    expect(new Date('2026-01-15T12:00:00Z').getTimezoneOffset()).toBe(-60)
    expect(new Date('2026-07-15T12:00:00Z').getTimezoneOffset()).toBe(-120)
  })
})

describe('localStorage', () => {
  it('can be written in one test', () => {
    localStorage.setItem('environment-check', 'set')
    expect(localStorage.getItem('environment-check')).toBe('set')
  })

  it('is empty again in the next one', () => {
    expect(localStorage.getItem('environment-check')).toBeNull()
  })
})

describe('browser APIs the app uses', () => {
  it('has the ones jsdom lacks, from src/test/polyfills.ts', () => {
    expect(window.matchMedia('(max-width: 640px)').matches).toBe(false)
    expect(() => new ResizeObserver(() => {}).observe(document.body)).not.toThrow()
    expect(() => document.body.scrollIntoView()).not.toThrow()
    expect(URL.createObjectURL(new Blob(['x']))).toMatch(/^blob:/)
    expect(typeof requestAnimationFrame).toBe('function')
  })
})

describe('<dialog>', () => {
  function openDialog(): HTMLDialogElement {
    const dialog = document.createElement('dialog')
    document.body.append(dialog)
    dialog.showModal()
    return dialog
  }

  function closeEvent(dialog: HTMLDialogElement): Promise<void> {
    return new Promise((resolve) => dialog.addEventListener('close', () => resolve(), { once: true }))
  }

  it('opens with showModal and closes with close, firing "close" afterwards', async () => {
    const dialog = openDialog()
    expect(dialog.open).toBe(true)
    const closed = closeEvent(dialog)
    dialog.close()
    expect(dialog.open).toBe(false)
    await closed
    dialog.remove()
  })

  it('closes on Escape after a "cancel" event', async () => {
    const dialog = openDialog()
    let cancelled = false
    dialog.addEventListener('cancel', () => {
      cancelled = true
    })
    const closed = closeEvent(dialog)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await closed
    expect(cancelled).toBe(true)
    expect(dialog.open).toBe(false)
    dialog.remove()
  })

  it('stays open on Escape when "cancel" is prevented', () => {
    const dialog = openDialog()
    dialog.addEventListener('cancel', (event) => event.preventDefault())
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(dialog.open).toBe(true)
    dialog.close()
    dialog.remove()
  })
})
