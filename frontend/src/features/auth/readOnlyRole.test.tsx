import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { overrideHandlers } from '../../test/demoApi'
import { addApplication, daysAgo, inDays } from '../../test/demoData'
import { renderApp } from '../../test/renderApp'

// The read-only DEMO role (a public demo instance of the backend): it sees everything and is offered no change.
// Every screen is checked for both roles, so a control missing for DEMO is known to exist for ADMIN.

type Role = 'ADMIN' | 'DEMO'

function signedInAs(role: Role) {
  if (role === 'DEMO') {
    overrideHandlers(http.get('/api/auth/me', () => HttpResponse.json({ id: 2, email: 'viewer@example.com', role })))
  }
}

/** Whether a control (button or link) with this exact name is on the page. */
function offered(name: string | RegExp): boolean {
  return screen.queryAllByRole('button', { name }).length + screen.queryAllByRole('link', { name }).length > 0
}

describe.each<[Role, boolean]>([['ADMIN', true], ['DEMO', false]])('as %s', (role, canWrite) => {
  it(`${canWrite ? 'offers' : 'hides'} the changes on the application details, and shows the data`, async () => {
    signedInAs(role)
    const created = await addApplication({
      position: 'Read only check', companyName: 'Viewer Corp', dateFound: inDays(-10), dateApplied: inDays(-9),
      stages: [['HR_SCREEN', daysAgo(5)]],
    })
    await renderApp({ at: `/applications/${created.id}` })
    await screen.findByRole('heading', { level: 1, name: 'Read only check' })

    // The data is there for both
    const history = screen.getByRole('region', { name: /status history/i })
    expect(within(history).getAllByText('HR screen').length).toBeGreaterThan(0)

    for (const control of [
      'Next step', 'Edit', 'More actions for this application', 'Actions for the HR screen entry',
      'Add contact', /Plan a step|Edit the planned step/, 'Save notes',
    ]) {
      expect(offered(control), `${String(control)} for ${role}`).toBe(canWrite)
    }
  })

  it(`${canWrite ? 'offers' : 'hides'} adding on the applications list`, async () => {
    signedInAs(role)
    await addApplication({ position: 'Listed for everyone', dateFound: inDays(-1) })
    await renderApp({ at: '/applications' })
    expect(await screen.findByText('Listed for everyone')).toBeInTheDocument()
    expect(offered('Add application')).toBe(canWrite)
  })

  it(`${canWrite ? 'offers' : 'hides'} the changes of a company and of documents`, async () => {
    signedInAs(role)
    const { user } = await renderApp({ at: '/companies/1' })
    await screen.findByRole('heading', { level: 1 })
    expect(offered('Edit')).toBe(canWrite)
    expect(offered('More actions for this company')).toBe(canWrite)

    await user.click(screen.getAllByRole('link', { name: 'Documents' })[0])
    await screen.findByRole('heading', { level: 1, name: 'Documents' })
    expect(offered('Upload document')).toBe(canWrite)
  })
})

describe('as DEMO', () => {
  it('is told the app is read-only', async () => {
    signedInAs('DEMO')
    await renderApp()
    expect(await screen.findByRole('note')).toHaveTextContent('Demo mode, read-only')
  })

  it('gets no form from a direct link to one', async () => {
    signedInAs('DEMO')
    const created = await addApplication({ position: 'Not editable', dateFound: inDays(-1) })
    await renderApp({ at: `/applications/${created.id}/edit` })
    expect(await screen.findByRole('heading', { level: 1, name: 'Editing is unavailable' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save application' })).not.toBeInTheDocument()
  })
})
