import type { components } from './schema'

/**
 * Request and response bodies of the API, generated from the backend's OpenAPI document
 * (`npm run api:generate`). Feature type files alias these instead of declaring types by hand.
 */
export type Schemas = components['schemas']
