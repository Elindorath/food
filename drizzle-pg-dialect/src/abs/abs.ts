import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import type {
  CustomNumberData,
  ElementOf,
  NumberData,
  NumericColumnType,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Number, custom columns included for their `number`, `bigint` or `BigNumber` data. */
type NumericArgument<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    NumericColumnType,
    NumberData | null,
    CustomNumberData | null
  >

/**
 * `abs(expression)`, of the type of `expression`.
 * Values are decoded as `expression` decodes them.
 *
 * @example
 * abs(t.balance) // abs("t"."balance")
 * abs(sql<number>`${t.end} - ${t.start}`) // abs("t"."end" - "t"."start")
 */
function abs<E extends SQLWrapper>(
  expression: NumericArgument<E>
): SQL<ElementOf<E>>
function abs(expression: SQLWrapper): SQL {
  return sql`abs(${expression})`.mapWith(valueDecoder(expression))
}

export { abs }
