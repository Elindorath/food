import { pgExtension } from 'drizzle-pg-extended'

// The `gin_trgm_ops` indexes of `recipe` and `ingredient`.
const pgTrgmExtension = pgExtension('pg_trgm', { ifNotExists: true })

// `unaccent()` in the searches of the repositories.
const unaccentExtension = pgExtension('unaccent', { ifNotExists: true })

export {
  pgTrgmExtension,
  unaccentExtension,
}
