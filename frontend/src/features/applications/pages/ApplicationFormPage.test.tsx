import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { DEMO_ACCESS_TOKEN } from '../../../demo/http'
import { apiFetch } from '../../../shared/api/http'
import { overrideHandlers } from '../../../test/demoApi'
import { addApplication } from '../../../test/demoData'
import { renderApp } from '../../../test/renderApp'

// Editing an application through the whole app: saving, and what happens when someone saved it in the meantime

/** Saves a change to the application from "another tab": the version the open form read is now outdated. */
async function changeElsewhere(id: number, position: string) {
  const current = await apiFetch<{ version: number, companyId: number, source: string, dateFound: string }>(
    `/applications/${id}`, {}, DEMO_ACCESS_TOKEN,
  )
  await apiFetch(`/applications/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ ...current, position }),
  }, DEMO_ACCESS_TOKEN)
}

async function openEditForm(position: string) {
  const created = await addApplication({ position })
  const app = await renderApp({ at: `/applications/${created.id}/edit` })
  await screen.findByRole('heading', { level: 1, name: 'Edit application' })
  const positionInput = await screen.findByLabelText('Position')
  await waitFor(() => expect(positionInput).toHaveValue(position))
  return { ...app, created, positionInput }
}

describe('editing an application', () => {
  it('saves the changes and opens the application', async () => {
    const { user, positionInput } = await openEditForm('Before the edit')
    await user.clear(positionInput)
    await user.type(positionInput, 'After the edit')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'After the edit' })).toBeInTheDocument()
  })

  it('keeps the edits and asks to reload when someone else saved first', async () => {
    const { user, created, positionInput } = await openEditForm('Original title')
    await changeElsewhere(created.id, 'Title from the other tab')

    await user.clear(positionInput)
    await user.type(positionInput, 'My unsaved title')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    const notice = await screen.findByRole('alert')
    expect(notice).toHaveTextContent('This application was changed elsewhere')
    // Nothing is thrown away without asking: the form still holds what was typed
    expect(positionInput).toHaveValue('My unsaved title')
    expect(notice).toHaveFocus()

    await user.click(within(notice).getByRole('button', { name: 'Reload' }))
    await waitFor(() => expect(screen.getByLabelText('Position')).toHaveValue('Title from the other tab'))
    expect(screen.queryByText('This application was changed elsewhere')).not.toBeInTheDocument()

    // The reloaded form carries the new version, so saving works now
    await user.click(screen.getByRole('button', { name: 'Save application' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Title from the other tab' })).toBeInTheDocument()
  })

  it('shows another conflict as an error and keeps the form, with no reload offered', async () => {
    overrideHandlers(http.put('/api/applications/:id', () => HttpResponse.json(
      { status: 409, title: 'Conflict', detail: 'The application cannot be sent before it was found' },
      { status: 409 },
    )))
    const { user, positionInput } = await openEditForm('Business rule')
    await user.type(positionInput, ' changed')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The application cannot be sent before it was found')
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument()
    expect(positionInput).toHaveValue('Business rule changed')
  })
})
