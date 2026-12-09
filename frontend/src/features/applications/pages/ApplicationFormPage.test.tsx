import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { DEMO_ACCESS_TOKEN } from '../../../demo/http'
import { apiFetch } from '../../../shared/api/http'
import { countRequests, overrideHandlers } from '../../../test/demoApi'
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

describe('the server refusing the application form', () => {
  // The backend's 400 (GlobalExceptionHandler), with the keys Bean Validation gives nested and class-level checks
  function validationProblem(errors: Record<string, string>) {
    return HttpResponse.json(
      { status: 400, title: 'Validation failed', detail: 'Request validation failed', errors },
      { status: 400 },
    )
  }

  async function saveRefused(errors: Record<string, string>) {
    overrideHandlers(http.put('/api/applications/:id', () => validationProblem(errors)))
    const app = await openEditForm('Refused by the server')
    await app.user.click(screen.getByRole('button', { name: 'Save application' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Some fields need correcting.')
    return app
  }

  it('shows the messages at their fields, salary ones included', async () => {
    await saveRefused({
      position: 'must not be blank',
      'salary.currency': 'must be a 3-letter currency code, e.g. PLN',
    })
    expect(screen.getByRole('textbox', { name: 'Position' })).toHaveAccessibleDescription('must not be blank')
    expect(screen.getByRole('textbox', { name: 'Currency' }))
      .toHaveAccessibleDescription('must be a 3-letter currency code, e.g. PLN')
    expect(screen.getByRole('textbox', { name: 'Location' })).toBeValid()
  })

  it('shows the min-above-max check at the maximum, and drops it when either bound is edited', async () => {
    const { user } = await saveRefused({ 'salary.rangeValid': 'min must not be greater than max' })
    const maximum = screen.getByRole('spinbutton', { name: 'Maximum' })
    expect(maximum).toBeInvalid()
    expect(maximum).toHaveAccessibleDescription('min must not be greater than max')

    await user.type(screen.getByRole('spinbutton', { name: 'Minimum' }), '1')
    expect(maximum).toBeValid()
    // It was the only message, so the general one goes with it
    expect(screen.queryByText('Some fields need correcting.')).not.toBeInTheDocument()
    // A message for the range has a field to show at, so it is not listed under the general error
    expect(screen.queryByText(/rangeValid/)).not.toBeInTheDocument()
  })

  it('shows a refused company at the company field, with the general message as the only alert', async () => {
    await saveRefused({ companyId: 'must not be null' })
    const company = screen.getByRole('combobox', { name: 'Company' })
    expect(company).toBeInvalid()
    expect(company).toHaveAccessibleDescription('must not be null')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  it('announces the form\'s own company check, which comes with no general message, at the company field', async () => {
    const { user } = await openEditForm('No company picked')
    const company = screen.getByRole('combobox', { name: 'Company' })
    // A name typed but not picked: editing keeps to existing companies (an empty field is the browser's required)
    await user.clear(company)
    await user.type(company, 'Not In The List Corp')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Pick an existing company from the list.')
    expect(company).toBeInvalid()
    expect(company).toHaveAccessibleDescription('Pick an existing company from the list.')
  })
})

describe('the next step note', () => {
  it('is named "What", with its character count read as its description', async () => {
    const { user } = await openEditForm('Note counter')
    const note = screen.getByRole('textbox', { name: 'What' })
    expect(note).toHaveAccessibleDescription('0/200')
    await user.type(note, 'HR call')
    expect(note).toHaveAccessibleDescription('7/200')
  })
})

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

describe('a position of only spaces', () => {
  it('is refused by the browser before anything is sent', async () => {
    const { user, created, positionInput } = await openEditForm('Soon blank')
    await user.clear(positionInput)
    await user.type(positionInput, '  ')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    expect(positionInput).toBeInvalid()
    expect((positionInput as HTMLInputElement).validationMessage).toBe('Enter more than spaces.')
    expect(countRequests('PUT', `/api/applications/${created.id}`)).toBe(0)
  })
})

describe('the salary currency', () => {
  it('is refused by the browser unless it is a 3-letter code, before anything is sent', async () => {
    const { user, created } = await openEditForm('Currency check')
    const currency = screen.getByRole<HTMLInputElement>('textbox', { name: 'Currency' })
    await user.type(currency, 'pl')
    await user.click(screen.getByRole('button', { name: 'Save application' }))

    expect(currency).toBeInvalid()
    expect(currency.validationMessage).toBe('Enter a 3-letter currency code, e.g. PLN.')
    expect(countRequests('PUT', `/api/applications/${created.id}`)).toBe(0)

    // Lower case is fine (the form sends it in upper case), and so is no currency at all
    await user.type(currency, 'n')
    expect(currency).toBeValid()
    await user.clear(currency)
    expect(currency).toBeValid()
  })
})
