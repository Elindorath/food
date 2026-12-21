import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Condition `C`, or `never` to reject it when its type is known and isn't a boolean. */
type ConditionArgument<C> = C extends undefined
  ? C
  : C extends Distinct
    ? never
    : unknown extends ElementOf<C>
      ? C
      : [ElementOf<C>] extends [boolean | null]
          ? C
          : never

type ConditionArguments<C extends readonly unknown[]> = { [K in keyof C]: ConditionArgument<C[K]> }

type LogicalResult<C extends readonly unknown[]> =
  | SQL<boolean | Extract<ElementOf<Exclude<C[number], undefined>>, null>>
  | UndefinedOf<C>

/** `undefined` when every condition of `C` can be `undefined`, as when `C` is an array of unknown length. */
type UndefinedOf<C extends readonly unknown[]> = number extends C['length']
  ? undefined
  : [{ [K in keyof C]: undefined extends C[K] ? never : K }[number]] extends [never]
      ? undefined
      : never

/**
 * `(condition and ...)`, whether every condition is true. `undefined` conditions are left out: the result is
 * `undefined` when there is none left, and typed so when every condition can be `undefined`.
 * The result is `NULL` when no condition is false and one of them is `NULL`.
 *
 * @example
 * and(eq(t.authorId, 1), search === undefined ? undefined : ilike(t.title, search)) // ("t"."author_id" = $1 and ...)
 * and(...conditions) // SQL | undefined
 */
function and<const C extends ReadonlyArray<SQLWrapper | undefined>>(
  ...conditions: ConditionArguments<C>
): LogicalResult<C>
function and(...conditions: Array<SQLWrapper | undefined>): SQL | undefined {
  return logical('and', conditions)
}

function logical(operator: string, conditions: ReadonlyArray<SQLWrapper | undefined>): SQL | undefined {
  const defined = conditions.filter((condition) => {
    return condition !== undefined
  })

  if (defined.length === 0) {
    return undefined
  }

  if (defined.length === 1) {
    return sql`${defined[0]}`
  }

  const separator = sql.raw(` ${operator} `)

  return sql`(${sql.join(defined, separator)})`
}

/** `not condition`, `NULL` when `condition` is `NULL`. */
function not<C extends SQLWrapper>(
  condition: ConditionArgument<C>
): SQL<boolean | Extract<ElementOf<C>, null>>
function not(condition: SQLWrapper): SQL {
  return sql`not ${condition}`
}

/**
 * `(condition or ...)`, whether one of the conditions is true, as {@link and} takes them.
 * The result is `NULL` when no condition is true and one of them is `NULL`.
 */
function or<const C extends ReadonlyArray<SQLWrapper | undefined>>(
  ...conditions: ConditionArguments<C>
): LogicalResult<C>
function or(...conditions: Array<SQLWrapper | undefined>): SQL | undefined {
  return logical('or', conditions)
}

export { and, not, or }
export type { ConditionArgument }
