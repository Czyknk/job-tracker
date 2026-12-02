import { Link } from 'react-router-dom'
import { emailHref, phoneHref } from '../../contacts/contactLinks'
import type { ContactResponse } from '../../contacts/contactTypes'
import styles from './CompanyContactsSection.module.css'

interface CompanyContactsSectionProps {
  companyName: string
  contacts: ContactResponse[]
  canWrite: boolean
}

/** The people at the company (recruiters, interviewers), to prepare for the next conversation. */
export function CompanyContactsSection({ companyName, contacts, canWrite }: CompanyContactsSectionProps) {
  return (
    <section className="pipeline-section" aria-labelledby="company-contacts-title">
      <div className="page-header">
        <div>
          <h2 id="company-contacts-title">Contacts at {companyName}</h2>
        </div>
        {canWrite && <Link className="button-secondary" to="/contacts/new">Add contact</Link>}
      </div>

      {contacts.length === 0 ? (
        <p className={styles.empty}>No contacts at this company yet.</p>
      ) : (
        <ul className={styles.list}>
          {contacts.map((contact) => (
            <li key={contact.id} className={styles.contact}>
              <Link className={styles.name} to={`/contacts/${contact.id}`}>
                {contact.firstName} {contact.lastName ?? ''}
              </Link>
              {contact.position && <span className={styles.position}>{contact.position}</span>}
              <span className={styles.links}>
                {contact.email && <a href={emailHref(contact.email)}>{contact.email}</a>}
                {contact.phone && <a href={phoneHref(contact.phone)}>{contact.phone}</a>}
                {contact.linkedinUrl && (
                  <a href={contact.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn</a>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
