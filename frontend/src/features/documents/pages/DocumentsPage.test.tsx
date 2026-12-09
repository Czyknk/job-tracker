import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../../test/renderApp'

async function openUploadForm() {
  const app = await renderApp({ at: '/documents' })
  await app.user.click(screen.getByRole('button', { name: 'Upload document' }))
  return app
}

/** A file of this many megabytes; the bytes are zeros. */
function fileOf(megabytes: number) {
  return new File([new Uint8Array(megabytes * 1024 * 1024)], 'cv.pdf', { type: 'application/pdf' })
}

describe('the file field of the upload form', () => {
  it('is named "File", with the size limit read as its description', async () => {
    await openUploadForm()
    const file = screen.getByLabelText('File')
    expect(file).toHaveAccessibleName('File')
    expect(file).toHaveAccessibleDescription('Up to 10 MB')
  })

  it('says a file over the limit is too large, as its description and not part of its name', async () => {
    const { user } = await openUploadForm()
    const file = screen.getByLabelText('File')
    await user.upload(file, fileOf(11))

    expect(file).toBeInvalid()
    // Invalid for the browser too, not only marked: that is what stops the form being submitted
    expect((file as HTMLInputElement).validity.customError).toBe(true)
    expect(file).toHaveAccessibleName('File')
    expect(file).toHaveAccessibleDescription('This file is 11.0 MB; the limit is 10 MB.')
    expect(screen.getByRole('alert')).toHaveTextContent('This file is 11.0 MB; the limit is 10 MB.')
  })
})
