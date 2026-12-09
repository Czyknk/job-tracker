import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { countRequests, overrideHandlers } from '../../../test/demoApi'
import { addApplication, inDays } from '../../../test/demoData'
import { renderApp } from '../../../test/renderApp'

// Adding a contact from another page and coming back to it (the returnTo parameter), through the whole app

async function fillAndSave(user: Awaited<ReturnType<typeof renderApp>>['user'], firstName: string) {
  await screen.findByRole('heading', { level: 1, name: 'Add contact' })
  await user.type(await screen.findByLabelText('First name'), firstName)
  await user.click(screen.getByRole('button', { name: 'Save contact' }))
}

describe('adding a contact from an application', () => {
  it('starts with its company chosen and comes back to the application, where the contact shows', async () => {
    const created = await addApplication({
      position: 'With a recruiter',
      companyName: 'Recruiting Corp',
      dateFound: inDays(-2),
    })
    const { user, url } = await renderApp({ at: `/applications/${created.id}` })
    await screen.findByRole('heading', { level: 1, name: 'With a recruiter' })

    const section = screen.getByRole('region', { name: 'Contacts at Recruiting Corp' })
    await user.click(within(section).getByRole('link', { name: 'Add contact' }))
    await screen.findByRole('heading', { level: 1, name: 'Add contact' })
    expect(screen.getByRole('option', { name: 'Recruiting Corp', selected: true })).toBeInTheDocument()

    await fillAndSave(user, 'Anna')
    await screen.findByRole('heading', { level: 1, name: 'With a recruiter' })
    expect(url()).toBe(`/applications/${created.id}`)
    expect(within(screen.getByRole('region', { name: 'Contacts at Recruiting Corp' }))
      .getByRole('link', { name: /Anna/ })).toBeInTheDocument()
  })

  it('goes back to the page it came from with Back too', async () => {
    const { user, url } = await renderApp({ at: '/contacts/new?company=1&returnTo=%2Fcompanies%2F1' })
    await screen.findByRole('heading', { level: 1, name: 'Add contact' })
    await user.click(await screen.findByRole('button', { name: 'Back' }))
    expect(url()).toBe('/companies/1')
  })
})

describe('the server refusing the contact form', () => {
  // The backend's 400 (GlobalExceptionHandler); the demo API does not validate like it
  function validationProblem(errors: Record<string, string>) {
    return HttpResponse.json(
      { status: 400, title: 'Validation failed', detail: 'Request validation failed', errors },
      { status: 400 },
    )
  }

  it('shows the messages at their fields, and drops each, then the general one, as fields are edited', async () => {
    overrideHandlers(http.post('/api/contacts', () => validationProblem({
      email: 'must be a well-formed email address',
      phone: 'size must be between 0 and 50',
    })))
    const { user } = await renderApp({ at: '/contacts/new?company=1' })
    await fillAndSave(user, 'Anna')

    expect(await screen.findByRole('alert')).toHaveTextContent('Some fields need correcting.')
    const email = screen.getByRole('textbox', { name: 'Email' })
    expect(email).toBeInvalid()
    expect(email).toHaveAccessibleDescription('must be a well-formed email address')
    expect(screen.getByRole('textbox', { name: 'Phone' })).toHaveAccessibleDescription('size must be between 0 and 50')
    expect(screen.getByRole('textbox', { name: 'First name' })).toBeValid()

    await user.type(email, 'anna@example.com')
    expect(email).toBeValid()
    expect(screen.getByRole('textbox', { name: 'Phone' })).toBeInvalid()
    expect(screen.getByRole('alert')).toHaveTextContent('Some fields need correcting.')

    await user.type(screen.getByRole('textbox', { name: 'Phone' }), '1')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('marks the company when the server refuses it', async () => {
    overrideHandlers(http.post('/api/contacts', () => validationProblem({ companyId: 'must not be null' })))
    const { user } = await renderApp({ at: '/contacts/new?company=1' })
    await fillAndSave(user, 'Anna')

    const company = await screen.findByRole('combobox', { name: 'Company' })
    await waitFor(() => expect(company).toHaveAccessibleDescription('must not be null'))
    expect(company).toBeInvalid()
  })
})

describe('a returnTo outside the app', () => {
  // A crafted link must not send the user to another site after saving or going back
  it.each([
    ['//evil.example', '%2F%2Fevil.example'],
    ['/\\evil.example', '%2F%5Cevil.example'],
    ['https://evil.example', 'https%3A%2F%2Fevil.example'],
  ])('is ignored for %s: saving opens the new contact', async (_returnTo, encoded) => {
    const { user, url } = await renderApp({ at: `/contacts/new?company=1&returnTo=${encoded}` })
    await fillAndSave(user, 'Crafted')
    await screen.findByRole('heading', { level: 1, name: /Crafted/ })
    expect(url()).toMatch(/^\/contacts\/\d+$/)
  })

  it('is ignored on Back: to the contacts list', async () => {
    const { user, url } = await renderApp({ at: '/contacts/new?company=1&returnTo=%2F%5Cevil.example' })
    await screen.findByRole('heading', { level: 1, name: 'Add contact' })
    await user.click(await screen.findByRole('button', { name: 'Back' }))
    expect(url()).toBe('/contacts')
  })
})

describe('a first name of only spaces', () => {
  it('is refused by the browser before anything is sent', async () => {
    const { user } = await renderApp({ at: '/contacts/new?company=1' })
    await fillAndSave(user, '  ')

    const firstName = screen.getByRole<HTMLInputElement>('textbox', { name: 'First name' })
    expect(firstName).toBeInvalid()
    expect(firstName.validationMessage).toBe('Enter more than spaces.')
    expect(countRequests('POST', '/api/contacts')).toBe(0)
  })
})
