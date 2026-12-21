import { inlineValues } from 'drizzle-pg-dialect/inline-values/inline-values'

import type { SQL } from 'drizzle-orm'
import type { ConditionArgument } from 'drizzle-pg-dialect/logical/logical'

/**
 * Condition of a partial index, for its `where()`. `condition` is a boolean, its values written as SQL literals:
 * drizzle-kit writes the index into migrations without its parameters.
 *
 * @example
 * index(indexName(t.createdAt)).on(t.createdAt).where(partialIndexCondition(isNull(t.processedAt)))
 */
export function partialIndexCondition<C extends SQL>(condition: ConditionArgument<C>): SQL {
  return inlineValues(condition)
}
