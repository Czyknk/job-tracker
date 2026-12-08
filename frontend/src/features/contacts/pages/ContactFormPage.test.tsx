import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
