import type { ReactNode, Ref } from 'react'
import { DOCUMENT_TYPE_LABELS } from '../../../shared/labels'
import { ActionMenu, type MenuAction } from '../../../shared/ui/ActionMenu'
import { documentMeta } from '../documentFormat'
import type { DocumentResponse } from '../documentTypes'
import styles from './DocumentRow.module.css'

interface DocumentRowProps {
  document: DocumentResponse
  /** The "⋯" menu; no menu when empty (e.g. read-only without a file). */
  actions: MenuAction[]
  /** Below the name and meta line: usage, or an editor that replaces them. */
  children?: ReactNode
  /** Hides the name and meta line, for an editor in their place. */
  editing?: boolean
  ref?: Ref<HTMLElement>
}

/**
 * One document: name, type and "Archived" chips, upload date and file details, and its actions. Archived documents
 * are muted. Focusable, so focus can come back here when an editor inside closes.
 */
export function DocumentRow({ document, actions, children, editing = false, ref }: DocumentRowProps) {
  return (
    <article
      ref={ref}
      className={styles.row}
      data-archived={document.archived || undefined}
      tabIndex={-1}
      aria-label={document.name}
    >
      <div className={styles.body}>
        {!editing && (
          <>
            <p className={styles.title}>
              <strong className={styles.name}>{document.name}</strong>
              <span className={styles.chip}>{DOCUMENT_TYPE_LABELS[document.type]}</span>
              {document.archived && <span className={`${styles.chip} ${styles.archivedChip}`}>Archived</span>}
            </p>
            <p className={styles.meta}>{documentMeta(document)}</p>
          </>
        )}
        {children}
      </div>
      {actions.length > 0 && !editing && (
        <div className={styles.menu}>
          <ActionMenu label={`Actions for ${document.name}`} actions={actions} />
        </div>
      )}
    </article>
  )
}
