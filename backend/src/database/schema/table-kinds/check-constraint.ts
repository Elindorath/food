// eslint-disable-next-line no-restricted-imports -- The check constraint this module types.
import { check } from 'drizzle-orm/pg-core'
import { inlineValues } from 'drizzle-pg-dialect/inline-values/inline-values'

import type { SQL } from 'drizzle-orm'
import type { ConditionArgument } from 'drizzle-pg-dialect/logical/logical'

/**
 * `constraint name check (condition)`. `condition` is a boolean, its values written as SQL literals: drizzle-kit writes
 * the constraint into migrations without its parameters.
 *
 * @example
 * checkConstraint(checkName(t.servings), gte(t.servings, 1)) // check ("servings" >= 1)
 */
export function checkConstraint<C extends SQL>(name: string, condition: ConditionArgument<C>) {
  return check(name, inlineValues(condition))
}
