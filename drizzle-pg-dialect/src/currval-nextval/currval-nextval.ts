import { sql } from 'drizzle-orm'
import { isPgSequence } from 'drizzle-orm/pg-core'

import type { SQL } from 'drizzle-orm'
import type { PgSequence } from 'drizzle-orm/pg-core'

/**
 * `currval(sequence)`, the value `nextval()` last returned for `sequence` in the current session.
 * PostgreSQL raises an error when `nextval()` hasn't been called for it in the session.
 * A Drizzle sequence is sent by its quoted name, qualified by its schema; a string as PostgreSQL reads a `regclass`.
 * The value is decoded to a `bigint`.
 *
 * @example
 * currval(orderNumber) // currval($1), with '"order_number"'
 * currval('public.order_number') // currval($1)
 */
function currval(sequence: string | PgSequence): SQL<bigint> {
  return sequenceFunction('currval', sequence)
}

/**
 * `nextval(sequence)`, advances `sequence` and returns its new value.
 * The sequence keeps advancing when the transaction is rolled back: its values can have gaps.
 * A Drizzle sequence is sent by its quoted name, qualified by its schema; a string as PostgreSQL reads a `regclass`.
 * The value is decoded to a `bigint`.
 *
 * @example
 * nextval(orderNumber) // nextval($1), with '"order_number"'
 * withDefault(bigint('number', { mode: 'bigint' }), nextval(orderNumber))
 */
function nextval(sequence: string | PgSequence): SQL<bigint> {
  return sequenceFunction('nextval', sequence)
}

function quotedIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`
}

/**
 * `functionName(sequence)`, with `sequence` sent as a parameter: the name of a Drizzle sequence is quoted and
 * qualified by its schema, a string is read as PostgreSQL reads a `regclass`, folding unquoted names to lower case.
 * The `bigint` value is decoded to a `bigint`, which keeps its precision.
 */
function sequenceFunction(
  functionName: 'currval' | 'nextval',
  sequence: string | PgSequence
): SQL<bigint> {
  const name = isPgSequence(sequence) ? sequenceName(sequence) : sequence

  // node-postgres hands `bigint` values to Drizzle as text.
  return sql`${sql.raw(functionName)}(${name})`.mapWith(BigInt)
}

/** Name of `sequence`, quoted and qualified by its schema, as `regclass` reads it. */
function sequenceName({ seqName, schema }: PgSequence): string {
  if (seqName === undefined) {
    throw new TypeError('A sequence function needs a named sequence')
  }

  return schema === undefined
    ? quotedIdentifier(seqName)
    : `${quotedIdentifier(schema)}.${quotedIdentifier(seqName)}`
}

export { currval, nextval }
