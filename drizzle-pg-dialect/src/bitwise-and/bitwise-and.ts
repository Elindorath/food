import { bindIfParam, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import type {
  BitColumnType,
  BitData,
  ElementOf,
  SameTypeArgument,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Integer or bit string, outside `distinct()`. Custom columns are accepted for their `number` or `bigint` data. */
type BitOperand<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    BitColumnType,
    BitData | null,
    bigint | number | null
  >

type NullOf<O> = O extends SQLWrapper ? Extract<ElementOf<O>, null> : never

/**
 * `(left & right)`, the bits set in both operands. `NULL` when an operand is.
 *
 * `right` is an expression or a value of the type of `left`. A value is sent as a parameter, encoded as the column of
 * `left` encodes it: PostgreSQL gives it its type. Two bit strings must have the same length.
 * Values are decoded as `left` decodes them.
 *
 * @example
 * bitwiseAnd(t.permissions, 4) // ("t"."permissions" & $1)
 * ne(bitwiseAnd(t.permissions, 4), 0) // ("t"."permissions" & $1) <> $2
 */
function bitwiseAnd<L extends SQLWrapper, const R>(
  left: BitOperand<L>,
  right: SameTypeArgument<L, R>
): SQL<ElementOf<L> | NullOf<R>>
function bitwiseAnd(left: SQLWrapper, right: unknown): SQL {
  return sql`(${left} & ${bindIfParam(right, left)})`.mapWith(valueDecoder(left))
}

export { bitwiseAnd }
