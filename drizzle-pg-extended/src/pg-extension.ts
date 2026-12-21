import { assertIdentifier, assertOptionalBoolean, assertText, fail, isRecord } from './definition-checks.ts'

// Registered, so that every copy of this module recognizes the definitions of the others.
const PG_EXTENSION = Symbol.for('drizzle-pg-extended:pgExtension')

type PgExtension = PgExtensionOptions & {
  readonly name: string;
  readonly [PG_EXTENSION]: true;
}

// The clauses of `CREATE EXTENSION`, PostgreSQL 18.
type PgExtensionOptions = {
  // `CASCADE`: also installs the extensions it needs, in `schema` when set, at their default version.
  readonly cascade?: boolean;
  // `IF NOT EXISTS`: an extension already installed, whatever its version or schema, is kept.
  readonly ifNotExists?: boolean;
  // `SCHEMA`: must already exist. An extension whose control file names a schema rejects any other, unless `cascade`.
  readonly schema?: string;
  // `VERSION`: the default version of the control file when not set.
  readonly version?: string;
}

function isPgExtension(value: unknown): value is PgExtension {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, PG_EXTENSION)
}

/**
 * An extension the schema or the queries need (`CREATE EXTENSION`, PostgreSQL 18).
 * `export const pgTrgmExtension = pgExtension('pg_trgm', { ifNotExists: true })` in a schema file.
 */
function pgExtension(name: string, options: PgExtensionOptions = {}): PgExtension {
  validateExtension(name, options)

  return Object.freeze({ ...options, name, [PG_EXTENSION]: true as const })
}

function validateExtension(name: unknown, options: unknown) {
  assertIdentifier(name, 'pgExtension name')

  const label = `pgExtension('${name}')`

  if (!isRecord(options)) {
    fail(label, 'options must be an object')
  }

  if (options.schema !== undefined) {
    assertIdentifier(options.schema, `${label} schema`)
  }

  if (options.version !== undefined) {
    assertText(options.version, `${label} version`)
  }

  assertOptionalBoolean(options.ifNotExists, `${label} ifNotExists`)
  assertOptionalBoolean(options.cascade, `${label} cascade`)
}

export { isPgExtension, pgExtension }
export type { PgExtension, PgExtensionOptions }
