import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { isNotFound, problemMessage } from '../../../shared/api/http'
import { PageHeader } from '../../../shared/layout/PageHeader'
import { FormError } from '../../../shared/ui/FormField'
import { ErrorState, LoadingState } from '../../../shared/ui/PageStates'
import { ActionMenu } from '../../../shared/ui/ActionMenu'
import { DetailFacts } from '../../../shared/ui/DetailFacts'
import { useConfirm } from '../../../shared/ui/useConfirm'
import { useAuth } from '../../auth/useAuth'
import { deleteContact, getContact } from '../contactApi'
import { emailHref, phoneHref } from '../contactLinks'
import type { ContactResponse } from '../contactTypes'

export function ContactDetailsPage() {
  const { contactId } = useParams()
  const numericContactId = Number(contactId)
  const invalidId = !Number.isInteger(numericContactId)
  const { accessToken, canWrite } = useAuth()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [contact, setContact] = useState<ContactResponse | null>(null)
  const [loading, setLoading] = useState(!invalidId)
  const [deleting, setDeleting] = useState(false)
  // loadError: the page could not be loaded; error: deleting failed
  const [loadError, setLoadError] = useState<unknown>(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!accessToken || invalidId) return
    let active = true
    getContact(numericContactId, accessToken)
      .then((result) => {
        if (active) setContact(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setLoadError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [accessToken, invalidId, numericContactId, reloadKey])

  function retry() {
    setLoadError(null)
    setLoading(true)
    setReloadKey((current) => current + 1)
  }

  async function handleDelete() {
    if (!accessToken || !contact) return
    const name = `${contact.firstName} ${contact.lastName ?? ''}`.trim()
    // The database also removes the person from the pipeline entries they were linked to
    const confirmed = await confirm({
      title: `Delete "${name}"?`,
      message: 'They are also removed from the pipeline entries they were linked to. This cannot be undone.',
      confirmLabel: 'Delete contact',
      danger: true,
    })
    if (!confirmed) return
    setDeleting(true)
    setError('')
    try {
      await deleteContact(contact.id, accessToken)
      navigate('/contacts')
    } catch (requestError) {
      setError(problemMessage(requestError, 'Unable to delete the contact.'))
    } finally {
      setDeleting(false)
    }
  }

  if (invalidId) {
    return (
      <section className="content-card">
        <h1>Invalid contact</h1>
        <Link className="button-secondary" to="/contacts">Back to contacts</Link>
      </section>
    )
  }

  return (
    <section className="content-card">
      <Link className="back-link" to="/contacts">Back to contacts</Link>
      {loading && <div className="detail-state"><LoadingState label="Loading contact" rows={2} /></div>}
      {loadError != null && (
        <div className="detail-state">
          {isNotFound(loadError) ? (
            <ErrorState title="Contact not found" message="It may have been deleted." />
          ) : (
            <ErrorState message={problemMessage(loadError, 'Unable to load the contact.')} onRetry={retry} />
          )}
        </div>
      )}
      <FormError message={error} />
      {contact && (
        <>
          <PageHeader
            title={`${contact.firstName} ${contact.lastName ?? ''}`.trim()}
            description={<Link to={`/companies/${contact.companyId}`}>{contact.companyName}</Link>}
            actions={canWrite && (
              <>
                <Link className="button-primary" to={`/contacts/${contact.id}/edit`}>Edit</Link>
                {/* Delete in the "⋯" menu, as on the application page, not as a big button under the content */}
                <ActionMenu
                  label="More actions for this contact"
                  actions={[{
                    label: deleting ? 'Deleting…' : 'Delete contact',
                    onSelect: () => void handleDelete(),
                    danger: true,
                    disabled: deleting,
                  }]}
                />
              </>
            )}
          />

          <DetailFacts
            editTo={canWrite ? `/contacts/${contact.id}/edit` : undefined}
            facts={[
              { label: 'Position', value: contact.position },
              { label: 'Email', value: contact.email && <a href={emailHref(contact.email)}>{contact.email}</a> },
              { label: 'Phone', value: contact.phone && <a href={phoneHref(contact.phone)}>{contact.phone}</a> },
              {
                label: 'LinkedIn',
                value: contact.linkedinUrl
                  && <a href={contact.linkedinUrl} target="_blank" rel="noreferrer">{contact.linkedinUrl}</a>,
              },
              { label: 'Notes', value: contact.notes },
            ]}
          />
        </>
      )}
    </section>
  )
}
