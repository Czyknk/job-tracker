import { useCallback, useMemo, useState } from 'react'

const NONE: ReadonlySet<string> = new Set()

/**
 * The server's field messages (fieldErrors from shared/api/http) for a form with these fields: the message of one
 * field, for FormField, and the messages of fields the form does not have, which must not be lost (FormError lists
 * them). A field's message goes away once the user edits that field (clear), and every message comes back with the
 * next answer of the server, a new errors object. allCleared tells when the user has edited every field with a
 * message, so the form's general message about them can go too; a message the form has no field for keeps it.
 * Pass a stable list of fields, e.g. a module constant.
 */
export function useFieldErrors<Field extends string>(errors: Record<string, string>, fields: readonly Field[]) {
  // The fields edited since these errors arrived; tied to the errors object, so new errors start with none
  const [edited, setEdited] = useState<{ errors: Record<string, string>, fields: ReadonlySet<string> }>(
    { errors, fields: NONE },
  )
  const editedFields = edited.errors === errors ? edited.fields : NONE

  const clear = useCallback((field: Field) => {
    if (!Object.hasOwn(errors, field)) return
    setEdited((current) => {
      const before = current.errors === errors ? current.fields : NONE
      return before.has(field) ? current : { errors, fields: new Set([...before, field]) }
    })
  }, [errors])

  return useMemo(() => ({
    errorOf: (field: Field): string | undefined =>
      (Object.hasOwn(errors, field) && !editedFields.has(field) ? errors[field] : undefined),
    others: Object.entries(errors).filter(([field]) => !(fields as readonly string[]).includes(field)),
    clear,
    allCleared: Object.keys(errors).length > 0 && Object.keys(errors).every((field) => editedFields.has(field)),
  }), [errors, fields, editedFields, clear])
}
