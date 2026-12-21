import { valueAggregate } from '../aggregate/aggregate.ts'
import type {
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import type {
  BitColumnType,
  BitData,
  ElementOf,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Integer or bit string. Custom columns are accepted for their `number` or `bigint` data. */
type BitArgument<E> = TypedArgument<
  E,
  BitColumnType,
  BitData | null,
  bigint | number | null
>

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type BitXorResult<E> = SQL<ElementOf<E> | null>

/**
 * `bit_xor([DISTINCT] expression)`, the bitwise exclusive OR of the non-null values,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 * Values of a column are decoded as the column decodes them.
 * Unlike `bit_and` and `bit_or`, `DISTINCT` changes the result: equal values no longer cancel out.
 *
 * @example
 * bitXor(t.checksum) // bit_xor("t"."checksum")
 * bitXor(distinct(t.checksum)) // bit_xor(distinct "t"."checksum")
 * bitXor(t.checksum).over(w => w.partitionBy(t.groupId))
 * // bit_xor("t"."checksum") over (partition by "t"."group_id")
 */
function bitXor<E extends SQLWrapper>(
  expression: BitArgument<Distinct<E>>
): UnorderedDistinctAggregateSQL<BitXorResult<E>>
function bitXor<E extends SQLWrapper>(
  expression: BitArgument<E>
): UnorderedAggregateSQL<BitXorResult<E>>
function bitXor(
  expression: SQLWrapper
): UnorderedAggregateSQL<SQL> | UnorderedDistinctAggregateSQL<SQL> {
  return valueAggregate('bit_xor', expression)
}

export { bitXor }
