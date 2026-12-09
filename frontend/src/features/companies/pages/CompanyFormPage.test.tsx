import { screen, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { countRequests, overrideHandlers } from '../../../test/demoApi'
import { renderApp } from '../../../test/renderApp'

// The company form with the server's validation through the whole app. The demo API does not validate like the
// backend, so the 400 is the backend's (GlobalExceptionHandler): a generic detail and the messages per field.
// The browser refuses a blank name before sending it, so these tests type a name and the server refuses it anyway.

function validationProblem(errors: Record<string, string>) {
  return HttpResponse.json(
    { status: 400, title: 'Validation failed', detail: 'Request validation failed', errors },
    { status: 400 },
  )
}

async function openNewCompanyForm() {
  const app = await renderApp({ at: '/companies/new' })
  await screen.findByRole('heading', { level: 1, name: 'Add company' })
  return app
}

describe('the server refusing the company form', () => {
  it('shows the message at its field, marks the field, and keeps what was typed', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({ name: 'Company name cannot be blank' })))
    const { user } = await openNewCompanyForm()
    await user.type(screen.getByLabelText('Name'), 'Acme')
    await user.type(screen.getByLabelText('Industry'), 'Fintech')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Some fields need correcting.')
    const name = screen.getByRole('textbox', { name: 'Name' })
    expect(name).toBeInvalid()
    expect(name).toHaveAccessibleDescription('Company name cannot be blank')
    // The generic detail of the problem is not shown: the field says more
    expect(screen.queryByText('Request validation failed')).not.toBeInTheDocument()

    const industry = screen.getByRole('textbox', { name: 'Industry' })
    expect(industry).toBeValid()
    expect(industry).toHaveValue('Fintech')
  })

  it('lists a message for a field the form does not have, instead of losing it', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({
      name: 'Company name cannot be blank',
      externalId: 'must be unique',
    })))
    const { user } = await openNewCompanyForm()
    await user.type(screen.getByLabelText('Name'), 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('listitem')).toHaveTextContent('externalId: must be unique')
    expect(within(alert).queryByText(/Company name cannot be blank/)).not.toBeInTheDocument()
  })

  it('shows any other refusal as before, with no field marked', async () => {
    overrideHandlers(http.post('/api/companies', () => HttpResponse.json(
      { status: 409, title: 'Conflict', detail: 'A company with this name already exists' },
      { status: 409 },
    )))
    const { user } = await openNewCompanyForm()
    await user.type(screen.getByLabelText('Name'), 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A company with this name already exists')
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeValid()
  })

  it('drops a field\'s message once the user edits that field, and keeps the others', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({
      name: 'Company name cannot be blank',
      website: 'must be a valid URL',
    })))
    const { user } = await openNewCompanyForm()
    await user.type(screen.getByLabelText('Name'), 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    await screen.findByText('Company name cannot be blank')

    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'A')
    expect(screen.queryByText('Company name cannot be blank')).not.toBeInTheDocument()
    expect(name).toBeValid()
    expect(name).not.toHaveAccessibleDescription()

    const website = screen.getByRole('textbox', { name: 'Website' })
    expect(website).toBeInvalid()
    expect(website).toHaveAccessibleDescription('must be a valid URL')
  })

  it('drops the general message together with the last field message', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({
      name: 'Company name cannot be blank',
      website: 'must be a valid URL',
    })))
    const { user } = await openNewCompanyForm()
    await user.type(screen.getByLabelText('Name'), 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Some fields need correcting.')

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'A')
    expect(screen.getByRole('alert')).toHaveTextContent('Some fields need correcting.')
    await user.type(screen.getByRole('textbox', { name: 'Website' }), 'x')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the general message while it lists a message the form has no field for', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({
      name: 'Company name cannot be blank',
      externalId: 'must be unique',
    })))
    const { user } = await openNewCompanyForm()
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    await screen.findByText('Company name cannot be blank')

    await user.type(name, 'A')
    // Editing cannot fix a field the form does not show, so the message saying what is wrong stays
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Some fields need correcting.')
    expect(within(alert).getByRole('listitem')).toHaveTextContent('externalId: must be unique')
  })

  it('shows an edited field\'s message again when the next save is refused the same way', async () => {
    overrideHandlers(http.post('/api/companies', () => validationProblem({ name: 'Company name cannot be blank' })))
    const { user } = await openNewCompanyForm()
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    await screen.findByText('Company name cannot be blank')

    await user.type(name, 'Acme')
    expect(screen.queryByText('Company name cannot be blank')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    expect(await screen.findByText('Company name cannot be blank')).toBeInTheDocument()
    expect(name).toBeInvalid()
    expect(screen.getByRole('alert')).toHaveTextContent('Some fields need correcting.')
  })

  it('drops the field messages of an earlier save as soon as the next one starts', async () => {
    let attempt = 0
    overrideHandlers(http.post('/api/companies', async () => {
      attempt += 1
      if (attempt === 1) return validationProblem({ name: 'Company name cannot be blank' })
      // The second save is slow, so the form can be seen while it is on its way
      await delay(100)
      return HttpResponse.json({ status: 409, title: 'Conflict', detail: 'A company with this name already exists' },
        { status: 409 })
    }))
    const { user } = await openNewCompanyForm()
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    await screen.findByText('Company name cannot be blank')

    await user.clear(name)
    await user.type(name, 'Taken Name Corp')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    // While saving, the old message is gone already
    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeInTheDocument()
    expect(screen.queryByText('Company name cannot be blank')).not.toBeInTheDocument()
    expect(name).toBeValid()

    expect(await screen.findByText('A company with this name already exists')).toBeInTheDocument()
    expect(screen.queryByText('Company name cannot be blank')).not.toBeInTheDocument()
    expect(name).toBeValid()
  })

  it('saves once the field is corrected', async () => {
    let refuse = true
    overrideHandlers(http.post('/api/companies', () => (refuse
      ? validationProblem({ name: 'Company name cannot be blank' })
      : undefined)))
    const { user } = await openNewCompanyForm()
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Acme')
    await user.click(screen.getByRole('button', { name: 'Save company' }))
    await screen.findByText('Company name cannot be blank')

    refuse = false
    await user.clear(name)
    await user.type(name, 'Fixed Name Corp')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Fixed Name Corp' })).toBeInTheDocument()
    expect(countRequests('POST', '/api/companies')).toBe(2)
  })
})

describe('a name of only spaces', () => {
  it('is refused by the browser, like an empty one, before anything is sent', async () => {
    const { user } = await openNewCompanyForm()
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' })
    await user.type(name, '   ')
    await user.click(screen.getByRole('button', { name: 'Save company' }))

    expect(name).toBeInvalid()
    expect(name.validationMessage).toBe('Enter more than spaces.')
    expect(countRequests('POST', '/api/companies')).toBe(0)

    // An empty name keeps the browser's own message for a required field
    await user.clear(name)
    expect(name).toBeInvalid()
    expect(name.validationMessage).not.toBe('Enter more than spaces.')

    await user.type(name, 'Acme')
    expect(name).toBeValid()
  })
})
