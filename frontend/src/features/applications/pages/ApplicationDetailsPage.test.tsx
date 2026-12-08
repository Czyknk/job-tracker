import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { countRequests } from '../../../test/demoApi'
import { addApplication, daysAgo, inDays } from '../../../test/demoData'
import { renderApp } from '../../../test/renderApp'

// The application details through the whole app: moving the status on, and correcting the history. Tests run
// with matchMedia matching nothing, so the page shows its phone layout: every section stacked, no tabs.

async function openDetails(position: string, stages: Parameters<typeof addApplication>[0] = {}) {
  const created = await addApplication({ position, dateFound: inDays(-20), dateApplied: inDays(-18), ...stages })
  const app = await renderApp({ at: `/applications/${created.id}` })
  await screen.findByRole('heading', { level: 1, name: position })
  return { ...app, created }
}

async function openNextStep(user: Awaited<ReturnType<typeof openDetails>>['user']) {
  await user.click(screen.getByRole('button', { name: 'Next step' }))
  return screen.findByRole('dialog', { name: 'Next step' })
}

function statusOptions(dialog: HTMLElement): string[] {
  const group = within(dialog).getByRole('group', { name: 'New status' })
  return within(group).getAllByRole('radio').map((radio) => (radio as HTMLInputElement).value)
}

/** The entries of the status history, newest first, as their status labels. */
function historyEntries(): string[] {
  const timeline = screen.getByRole('region', { name: /status history/i }).querySelector('ol')!
  return Array.from(timeline.children).map((entry) => within(entry as HTMLElement).getAllByText(/./)[0].textContent!)
}

describe('moving the status on', () => {
  it('offers only the later stages and the end states', async () => {
    const { user } = await openDetails('Options check', { stages: [['TECH_TASK', daysAgo(10)]] })
    const dialog = await openNextStep(user)
    expect(statusOptions(dialog)).toEqual([
      'TECH_INTERVIEW', 'FINAL_INTERVIEW', 'OFFER_RECEIVED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'GHOSTED',
    ])
    // The next stage is the default
    expect(within(dialog).getByRole('radio', { checked: true })).toHaveAttribute('value', 'TECH_INTERVIEW')
  })

  it('moves to the next stage and shows it in the history', async () => {
    const { user, created } = await openDetails('Moves on')
    const dialog = await openNextStep(user)
    await user.click(within(dialog).getByRole('button', { name: 'Move to HR screen' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(historyEntries()[0]).toBe('HR screen'))
    expect(countRequests('POST', `/api/applications/${created.id}/status`)).toBe(1)
  })

  it('asks before a status that ends the process, and then offers no next step', async () => {
    const { user } = await openDetails('Ends here')
    const dialog = await openNextStep(user)
    await user.click(within(dialog).getByRole('radio', { name: 'Rejected' }))
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }))
    expect(within(dialog).getByText(/This ends the process/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Move to Rejected' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText(/This process has ended with/)).toHaveTextContent('Rejected')
    expect(screen.queryByRole('button', { name: 'Next step' })).not.toBeInTheDocument()
  })

  it('marks an offer found as applied from the main button', async () => {
    const created = await addApplication({ position: 'Not applied yet', dateFound: inDays(-3) })
    const { user } = await renderApp({ at: `/applications/${created.id}` })
    await screen.findByRole('heading', { level: 1, name: 'Not applied yet' })

    await user.click(screen.getByRole('button', { name: 'Mark as applied' }))
    const dialog = await screen.findByRole('dialog', { name: 'Mark as applied' })
    await user.click(within(dialog).getByRole('button', { name: 'Move to Applied' }))

    await waitFor(() => expect(historyEntries()[0]).toBe('Applied'))
    expect(screen.getByRole('button', { name: 'Next step' })).toBeInTheDocument()
  })
})

describe('correcting the history', () => {
  it('refuses a correction that would put a final status before a later stage, and keeps the history', async () => {
    const { user } = await openDetails('Correction refused', { stages: [['HR_SCREEN', daysAgo(10)]] })
    expect(historyEntries()).toEqual(['HR screen', 'Applied', 'Found'])

    await user.click(screen.getByRole('button', { name: 'Actions for the Applied entry' }))
    await user.click(screen.getByRole('button', { name: 'Edit entry' }))
    const editor = screen.getByRole('form', { name: 'Edit the Applied entry' })
    await user.selectOptions(within(editor).getByLabelText('Status'), 'REJECTED')
    await user.click(within(editor).getByRole('button', { name: 'Save entry' }))

    expect(await within(editor).findByRole('alert'))
      .toHaveTextContent('Rejected ends the process, so it must be the last entry')
    expect(historyEntries()).toEqual(['HR screen', 'Applied', 'Found'])
  })

  it('saves a valid correction', async () => {
    const { user } = await openDetails('Correction saved', { stages: [['HR_SCREEN', daysAgo(10)]] })

    await user.click(screen.getByRole('button', { name: 'Actions for the HR screen entry' }))
    await user.click(screen.getByRole('button', { name: 'Edit entry' }))
    const editor = screen.getByRole('form', { name: 'Edit the HR screen entry' })
    await user.selectOptions(within(editor).getByLabelText('Status'), 'TECH_TASK')
    await user.click(within(editor).getByRole('button', { name: 'Save entry' }))

    await waitFor(() => expect(historyEntries()).toEqual(['Tech task', 'Applied', 'Found']))
  })
})
