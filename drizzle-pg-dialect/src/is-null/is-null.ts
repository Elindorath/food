import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NotDistinct<E> = E extends Distinct ? never : E

/** `expression is not null`, as {@link isNull} takes it. */
function isNotNull<E extends SQLWrapper>(expression: NotDistinct<E>): SQL<boolean> {
  return sql`${expression} is not null`
}

/**
 * `expression is null`. A `NOT NULL` column is accepted: it is `NULL` on the missing side of an outer join.
 *
 * @example
 * isNull(t.deletedAt) // "t"."deleted_at" is null
 */
function isNull<E extends SQLWrapper>(expression: NotDistinct<E>): SQL<boolean> {
  return sql`${expression} is null`
}

export { isNotNull, isNull }
