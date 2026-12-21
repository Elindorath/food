import { is, SQL } from 'drizzle-orm'
import { inlineValues, sqlLiteral } from 'drizzle-pg-dialect/inline-values/inline-values'

import type { HasDefault } from 'drizzle-orm'
import type { PgColumnBuilderBase } from 'drizzle-orm/pg-core'
import type { ElementOf } from 'drizzle-pg-dialect/expression/expression'

/** Data of the column `B` builds, as `.$type<T>()` gives it. */
type DataOf<B extends PgColumnBuilderBase> = B['_'] extends { $type: infer T; } ? T : B['_']['data']

/**
 * `V`, or `never` to reject it when it is, against the column `B` builds:
 * - an SQL expression whose type is known and isn't the column's, `null` included,
 * - a value that isn't one of the column's. Arrays given as literals are readonly tuples.
 */
type DefaultArgument<B extends PgColumnBuilderBase, V> = V extends SQL
  ? unknown extends ElementOf<V>
    ? V
    : [ElementOf<V>] extends [DataOf<B> | null]
        ? V
        : never
  : V extends Readonly<DataOf<B>>
    ? V
    : never

/**
 * `builder` with the default `value`: an SQL expression of the column's type, or a value of it, written as an SQL
 * literal. drizzle-kit writes a default into migrations without parameters, and a value without its column encoder:
 * a value is encoded as a parameter is.
 *
 * @example
 * withDefault(instant('created_at').notNull(), now()) // default now()
 * withDefault(plainTime('reminder_time').notNull(), Temporal.PlainTime.from('17:00')) // default '17:00:00'
 * withDefault(text('tags').array().notNull(), []) // default '{}'
 */
export function withDefault<B extends PgColumnBuilderBase & { default: (expression: SQL) => HasDefault<B>; }, const V>(
  builder: B,
  value: DefaultArgument<B, V>,
): HasDefault<B> {
  const defaultValue = is(value, SQL) ? inlineValues(value) : sqlLiteral(value)

  // eslint-disable-next-line no-restricted-syntax -- The default this helper types.
  return builder.default(defaultValue)
}
