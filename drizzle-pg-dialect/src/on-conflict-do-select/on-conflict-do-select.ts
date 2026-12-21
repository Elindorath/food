import { getTableColumns, is, SQL, sql, StringChunk } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { valueDecoder } from '../expression/expression.ts'
import type { ConditionArgument } from '../logical/logical.ts'
import { conflictDoNothing } from '../row-values/row-values.ts'
import type { ConflictTarget } from '../row-values/row-values.ts'

import type { GetColumnData } from 'drizzle-orm'
import type { PgColumn, PgInsertConfig, PgTable } from 'drizzle-orm/pg-core'

type ConflictingInsert<T extends PgTable> = {
  onConflictDoNothing: (config: ReturnType<typeof conflictDoNothing<T, SQL>>) => { returning: unknown; };
}

/** The lock `do select` takes on the conflicting row. */
type RowLock = 'key share' | 'no key update' | 'share' | 'update'

/**
 * `"old".column`, for `.returning()`: the value of `column` before the statement, `NULL` for an inserted row.
 *
 * Drizzle renders the columns at the top of a `.returning()` field without their table: the column of the `old`
 * alias is nested one level deeper to keep it.
 *
 * @example
 * old(t.id) // "old"."id"
 */
function old<C extends PgColumn>(column: C): SQL<GetColumnData<C, 'raw'> | null> {
  const key = Object.entries(getTableColumns(column.table)).find(([, tableColumn]) => {
    return tableColumn === column
  })?.[0]

  if (key === undefined) {
    throw new Error('old() expects a column of its table')
  }

  const before = new SQL<GetColumnData<C, 'raw'> | null>([new SQL([alias(column.table, 'old')[key]])])

  return before.mapWith(valueDecoder(column))
}

/**
 * `query` with `on conflict (target) do select` (PostgreSQL 19): a conflicting row is returned instead of inserted.
 * Only `.returning()` may follow, as `do select` requires it. `targetWhere` is the predicate of a partial index;
 * `where` filters the conflicting row, which is not returned when it fails.
 *
 * @example
 * onConflictDoSelect(db.insert(t).values(insertValues(t, row)), t, { target: t.id })
 *   .returning({ id: t.id, replayed: isNotNull(old(t.id)) })
 */
function onConflictDoSelect<T extends PgTable, Q extends ConflictingInsert<T>, TW extends SQL, W extends SQL>(
  query: Q,
  table: T,
  config: { target: ConflictTarget<T>; lock?: RowLock; targetWhere?: ConditionArgument<TW>; where?: ConditionArgument<W>; },
): Pick<ReturnType<Q['onConflictDoNothing']>, 'returning'> {
  const result = query.onConflictDoNothing(config.targetWhere === undefined
    ? conflictDoNothing(table, { target: config.target })
    : conflictDoNothing(table, { target: config.target, where: config.targetWhere }))
  const lock = config.lock === undefined ? undefined : sql.raw(` for ${config.lock}`)
  const where = config.where === undefined ? undefined : sql` where ${config.where}`

  replaceDoNothing(result, sql` do select${lock}${where}`)

  return result
}

// Drizzle has no `do select`: the action Drizzle renders for `onConflictDoNothing()` is replaced by `action`.
function replaceDoNothing(query: unknown, action: SQL) {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Drizzle keeps the clauses of a query in its private `config`.
  const chunks = (query as { config: PgInsertConfig; }).config.onConflict?.queryChunks ?? []
  const last = chunks.at(-1)

  if (!is(last, StringChunk) || last.value.join('') !== ' do nothing') {
    throw new Error('onConflictDoSelect() expects the `on conflict` clause of Drizzle to end with ` do nothing`')
  }

  chunks[chunks.length - 1] = action
}

export { old, onConflictDoSelect }
