import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { overrideHandlers } from '../../../test/demoApi'
import { addApplication, daysAgo, inDays } from '../../../test/demoData'
import { renderApp } from '../../../test/renderApp'

// The applications list through the whole app: its state in the URL, the row cues and the empty and error states

/**
 * A quick filter chip, e.g. "No response" with its hint "14+ days". The accessible name is "No response 14+ days"
 * in browsers; dom-accessibility-api trims the hint's leading space, so either spelling is accepted.
 */
function quickFilter(label: string, hint: string) {
  const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return screen.findByRole('button', { name: new RegExp(`^${escaped(label)}\\s*${escaped(hint)}$`) })
}

/** The list row of an application, by its position. */
async function row(position: string): Promise<HTMLElement> {
  return (await screen.findByText(position)).closest('li')!
}

function cueTexts(rowElement: HTMLElement): string[] {
  return within(rowElement).queryAllByRole('listitem').map((cue) => cue.textContent ?? '')
}

describe('the list state in the URL', () => {
  it('opens with the tab and filters of the URL', async () => {
    await addApplication({ position: 'URL filter target', dateFound: inDays(-10), dateApplied: inDays(-9) })
    await renderApp({ at: '/applications?view=all&status=APPLIED&q=filter%20target' })

    expect(screen.getByRole('link', { name: 'All', current: 'page' })).toBeInTheDocument()
    expect(screen.getByLabelText('Status')).toHaveValue('APPLIED')
    expect(screen.getByLabelText('Search')).toHaveValue('filter target')
    await row('URL filter target')
    expect(screen.getAllByRole('link', { name: /filter target/ })).toHaveLength(1)
  })

  it('writes tab, filters and search into the URL, and clears the filters but not the tab', async () => {
    const { user, url } = await renderApp({ at: '/applications' })

    await user.click(screen.getByRole('link', { name: 'Closed' }))
    expect(url()).toBe('/applications?view=closed')

    await user.selectOptions(screen.getByLabelText('Status'), 'REJECTED')
    expect(url()).toBe('/applications?view=closed&status=REJECTED')

    // The search reaches the URL after a short pause, not on every key
    await user.type(screen.getByLabelText('Search'), 'no such position')
    await waitFor(() => expect(url()).toBe('/applications?view=closed&status=REJECTED&q=no+such+position'))
    expect(await screen.findByText('No applications match these filters')).toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: 'Clear filters' })[0])
    expect(url()).toBe('/applications?view=closed')
    expect(screen.getByLabelText('Search')).toHaveValue('')
  })

  it('toggles a quick filter on the Active tab', async () => {
    const { user, url } = await renderApp({ at: '/applications' })
    const noResponse = await screen.findByRole('button', { name: /No response/ })

    await user.click(noResponse)
    expect(url()).toBe('/applications?cue=stale')
    expect(noResponse).toHaveAttribute('aria-pressed', 'true')

    await user.click(noResponse)
    expect(url()).toBe('/applications')
  })
})

describe('row cues', () => {
  it('shows why a row needs attention', async () => {
    await addApplication({ position: 'Waiting long', dateFound: inDays(-30), dateApplied: inDays(-20) })
    await addApplication({ position: 'Deadline close', deadline: inDays(1) })
    await renderApp({ at: '/applications' })

    expect(cueTexts(await row('Waiting long'))).toContain('No response for 20 days')
    expect(cueTexts(await row('Deadline close'))).toContain('Deadline tomorrow')
  })

  // A pair: the second test proves the settings of the first are not cached across tests (resetSettingsCache)
  it('uses the thresholds from the server settings', async () => {
    overrideHandlers(http.get('/api/settings', () => HttpResponse.json({ staleDays: 3, deadlineDays: 7 })))
    await addApplication({ position: 'Threshold row', dateFound: inDays(-10), dateApplied: inDays(-5) })
    await renderApp({ at: '/applications' })

    expect(await quickFilter('No response', '3+ days')).toBeInTheDocument()
    expect(cueTexts(await row('Threshold row'))).toContain('No response for 5 days')
  })

  it('loads the settings again in the next test', async () => {
    await addApplication({ position: 'Threshold row', dateFound: inDays(-10), dateApplied: inDays(-5) })
    await renderApp({ at: '/applications' })

    expect(await quickFilter('No response', '14+ days')).toBeInTheDocument()
    expect(cueTexts(await row('Threshold row'))).not.toContain('No response for 5 days')
  })
})

describe('empty and failed lists', () => {
  const emptyPage = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }

  it('explains an empty tab', async () => {
    overrideHandlers(http.get('/api/applications', () => HttpResponse.json(emptyPage)))
    await renderApp({ at: '/applications?view=archived' })
    expect(await screen.findByText('No archived applications')).toBeInTheDocument()
  })

  it('offers to try again after an error, and then shows the list', async () => {
    // Failing until the server "recovers": StrictMode sends the first list request twice, so one failure is not enough
    let serverDown = true
    overrideHandlers(http.get('/api/applications', () => (serverDown
      ? HttpResponse.json({ status: 500, title: 'Server error', detail: 'Database unavailable' }, { status: 500 })
      : undefined)))
    await addApplication({ position: 'After the retry', stages: [['APPLIED', daysAgo(1)]] })
    const { user } = await renderApp({ at: '/applications' })

    const failure = await screen.findByRole('alert')
    expect(failure).toHaveTextContent('Database unavailable')
    serverDown = false
    await user.click(within(failure).getByRole('button', { name: 'Try again' }))
    await row('After the retry')
  })
})
