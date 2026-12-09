import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addApplication } from '../../../test/demoData'
import { countRequests } from '../../../test/demoApi'
import { renderApp } from '../../../test/renderApp'

// Quick add through the whole app: the dialog, its duplicate hint and what saving leads to

async function openQuickAdd() {
  const app = await renderApp({ at: '/applications' })
  await app.user.click(screen.getByRole('button', { name: 'Add application' }))
  const dialog = await screen.findByRole('dialog', { name: 'New application' })
  return { ...app, dialog }
}

describe('quick add', () => {
  it('adds an application with a new company and opens it', async () => {
    const { user, dialog, url } = await openQuickAdd()

    const company = within(dialog).getByRole('combobox', { name: 'Company' })
    await user.type(company, 'Brand New Company')
    await user.type(within(dialog).getByLabelText('Position'), 'Platform engineer')
    expect(company).toHaveAccessibleDescription('New company “Brand New Company” will be created.')
    await user.click(within(dialog).getByRole('button', { name: 'Add application' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Platform engineer' })).toBeInTheDocument()
    expect(url()).toMatch(/^\/applications\/\d+$/)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('Added Platform engineer at Brand New Company')).toBeInTheDocument()
  })

  it('warns about an offer with the same link, however it was pasted, and still lets it be added', async () => {
    await addApplication({
      companyName: 'Link Corp',
      position: 'Data engineer',
      offerUrl: 'https://jobs.example.com/offers/123',
    })
    const { user, dialog } = await openQuickAdd()

    await user.type(within(dialog).getByLabelText('Offer URL'), 'WWW.jobs.example.com/offers/123/')
    const hint = await within(dialog).findByRole('status')
    expect(hint).toHaveTextContent('Possibly added already')
    expect(within(hint).getByRole('link', { name: /Data engineer · Link Corp/ })).toBeInTheDocument()
    expect(hint).toHaveTextContent('same link')

    await user.type(within(dialog).getByRole('combobox', { name: 'Company' }), 'Link Corp')
    await user.type(within(dialog).getByLabelText('Position'), 'Data engineer')
    await user.click(within(dialog).getByRole('button', { name: 'Add application' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Data engineer' })).toBeInTheDocument()
  })

  it('warns about the same position at a company picked from the list', async () => {
    await addApplication({ companyName: 'Position Corp', position: 'Senior  Backend Developer' })
    const { user, dialog } = await openQuickAdd()

    await user.type(within(dialog).getByRole('combobox', { name: 'Company' }), 'Position')
    await user.click(await within(dialog).findByRole('option', { name: 'Position Corp' }))
    await user.type(within(dialog).getByLabelText('Position'), 'senior backend developer')

    const hint = await within(dialog).findByRole('status')
    expect(hint).toHaveTextContent('same position')
  })

  it('does not check for duplicates on every key', async () => {
    const { user, dialog } = await openQuickAdd()
    await user.type(within(dialog).getByLabelText('Offer URL'), 'https://jobs.example.com/offers/999')
    // The check waits for a pause in typing (400 ms), so a whole typed link costs one request
    await waitFor(() => expect(countRequests('GET', '/api/applications/duplicates')).toBeGreaterThan(0))
    expect(countRequests('GET', '/api/applications/duplicates')).toBe(1)
  })

  it('refuses a position of only spaces before anything is sent', async () => {
    const { user, dialog } = await openQuickAdd()
    await user.type(within(dialog).getByRole('combobox', { name: 'Company' }), 'Blank Position Corp')
    const position = within(dialog).getByLabelText<HTMLInputElement>('Position')
    await user.type(position, '  ')
    await user.click(within(dialog).getByRole('button', { name: 'Add application' }))

    expect(position).toBeInvalid()
    expect(position.validationMessage).toBe('Enter more than spaces.')
    expect(countRequests('POST', '/api/applications')).toBe(0)
    expect(screen.getByRole('dialog', { name: 'New application' })).toBeInTheDocument()
  })

  it('closes on Cancel without adding anything', async () => {
    const { user, dialog } = await openQuickAdd()
    await user.type(within(dialog).getByLabelText('Position'), 'Never saved')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(countRequests('POST', '/api/applications')).toBe(0)
  })
})
