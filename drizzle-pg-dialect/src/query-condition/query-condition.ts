import type { ConditionArgument } from '../logical/logical.ts'

import type { SQL } from 'drizzle-orm'

/**
 * `condition`, for the `.where()` and `.having()` of a query, the condition of a join and the filter of `db.$count()`:
 * Drizzle accepts there any SQL. A condition whose type is known must be a boolean. `undefined` leaves the query
 * unfiltered.
 *
 * @example
 * db.select().from(t).where(queryCondition(and(eq(t.id, id), isNull(t.deletedAt))))
 * db.select({ authorId: t.authorId }).from(t).groupBy(groupKeys(t.authorId)).having(queryCondition(gt(count(), 1)))
 * db.select().from(t).innerJoin(u, queryCondition(eq(u.id, t.authorId)))
 * db.$count(t, queryCondition(isNull(t.deletedAt)))
 */
export function queryCondition<C extends SQL | undefined>(condition: ConditionArgument<C>): C {
  return condition
}
