import { useMemo } from 'react'

/**
 * The server's field messages (fieldErrors from shared/api/http) for a form with these fields: the message of one
 * field, for FormField, and the messages of fields the form does not have, which must not be lost (FormError lists
 * them). Pass a stable list of fields, e.g. a module constant.
 */
export function useFieldErrors<Field extends string>(errors: Record<string, string>, fields: readonly Field[]) {
  return useMemo(() => ({
    errorOf: (field: Field): string | undefined => (Object.hasOwn(errors, field) ? errors[field] : undefined),
    others: Object.entries(errors).filter(([field]) => !(fields as readonly string[]).includes(field)),
  }), [errors, fields])
}
