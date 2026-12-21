import { inlineValues } from 'drizzle-pg-dialect/inline-values/inline-values'

import type { SQL } from 'drizzle-orm'

/**
 * Expression of an index, for its `on()` or `using()`, its values written as SQL literals: drizzle-kit writes the index
 * into migrations without its parameters. A column is given as it is, with `.op()` for its operator class.
 *
 * @example
 * index(objectName('ix', t.id.table, 'total')).on(indexExpression(add(t.prepDuration, t.cookDuration)))
 * index(objectName('ix', t.id.table, 'title', 'trgm')).using('gin', t.title.op('gin_trgm_ops'))
 */
export function indexExpression<T>(expression: SQL<T>): SQL<T> {
  return inlineValues(expression)
}
