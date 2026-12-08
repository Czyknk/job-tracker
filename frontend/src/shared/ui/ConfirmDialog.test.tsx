import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEMO_ACCESS_TOKEN } from '../../demo/http'
import { NOW, renderApp } from '../../test/renderApp'
import { countRequests } from '../../test/demoApi'
import { apiFetch } from '../api/http'

// The app's confirmation dialog (ConfirmProvider, a native <dialog>), on deleting a company: only an explicit
// confirmation deletes, and closing it any other way leaves everything as it was. The <dialog> of jsdom gets its
// showModal, close and Escape from src/test/polyfills.ts, so Escape here checks how the app treats a dialog closed
// without an answer, not how a browser closes it.

/** A company of its own, with no applications, so the server lets it be deleted. */
async function addCompany(name: string): Promise<number> {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  const company = await apiFetch<{ id: number }>('/companies', {
    method: 'POST',
    body: JSON.stringify({ name }),
  }, DEMO_ACCESS_TOKEN)
  return company.id
}

async function askToDelete(name: string) {
  const id = await addCompany(name)
  const app = await renderApp({ at: `/companies/${id}` })
  await screen.findByRole('heading', { level: 1, name })
  const menuButton = screen.getByRole('button', { name: 'More actions for this company' })
  await app.user.click(menuButton)
  await app.user.click(screen.getByRole('button', { name: 'Delete company' }))
  const dialog = await screen.findByRole('dialog', { name: `Delete "${name}"?` })
  return { ...app, id, dialog, menuButton }
}

async function expectClosedWithoutDeleting(id: number, menuButton: HTMLElement) {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(countRequests('DELETE', `/api/companies/${id}`)).toBe(0)
  // Focus goes back to where it was: the menu button, since the menu item is gone
  expect(menuButton).toHaveFocus()
}

describe('the delete confirmation', () => {
  it('says what is deleted and starts on Cancel, so a stray Enter does not delete', async () => {
    const { dialog, user, id, menuButton } = await askToDelete('Careful Corp')
    expect(dialog).toHaveTextContent('Its contacts are deleted with it. This cannot be undone.')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await user.keyboard('{Enter}')
    await expectClosedWithoutDeleting(id, menuButton)
  })

  it('deletes nothing on Cancel', async () => {
    const { dialog, user, id, menuButton } = await askToDelete('Kept By Cancel')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await expectClosedWithoutDeleting(id, menuButton)
    expect(screen.getByRole('heading', { level: 1, name: 'Kept By Cancel' })).toBeInTheDocument()
  })

  it('deletes nothing on Escape', async () => {
    const { user, id, menuButton } = await askToDelete('Kept By Escape')
    await user.keyboard('{Escape}')
    await expectClosedWithoutDeleting(id, menuButton)
  })

  it('deletes once on the confirming button, and goes to the companies', async () => {
    const { dialog, user, id, url } = await askToDelete('Deleted Corp')
    await user.click(within(dialog).getByRole('button', { name: 'Delete company' }))

    await screen.findByRole('heading', { level: 1, name: 'Companies' })
    expect(url()).toBe('/companies')
    expect(countRequests('DELETE', `/api/companies/${id}`)).toBe(1)
    expect(screen.queryByText('Deleted Corp')).not.toBeInTheDocument()
  })
})
