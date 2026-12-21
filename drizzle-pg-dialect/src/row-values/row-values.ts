import { alias } from 'drizzle-orm/pg-core'

import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf } from '../expression/expression.ts'
import type { ConditionArgument } from '../logical/logical.ts'

import type { Column, GetColumnData, SQL, SQLWrapper } from 'drizzle-orm'
import type { PgInsertValue, PgTable, PgUpdateSetSource } from 'drizzle-orm/pg-core'

type CheckedRow<T extends PgTable, V> = { [K in keyof V]: ExpressionValue<ColumnData<T, K>, V[K]> }

type CheckedRows<T extends PgTable, V> = V extends readonly unknown[] ? { [I in keyof V]: CheckedRow<T, V[I]> } : CheckedRow<T, V>

type ColumnData<T extends PgTable, K> = K extends keyof T['_']['columns']
  ? T['_']['columns'][K] extends Column
    ? GetColumnData<T['_']['columns'][K]>
    : never
  : never

/** Columns of the unique index or constraint a conflict is on. */
type ConflictTarget<T extends PgTable> = TableColumn<T> | [TableColumn<T>, ...Array<TableColumn<T>>]

type ConflictUpdate<T extends PgTable, V> = {
  set: V;
  target: Array<TableColumn<T>> | TableColumn<T>;
  setWhere?: SQL;
  targetWhere?: SQL;
}

/**
 * `V`, or `never` to reject it when it is an expression outside `distinct()` whose type is known and isn't `Data`,
 * `null` included for a `NOT NULL` column. Drizzle types the other values.
 */
type ExpressionValue<Data, V> = V extends SQLWrapper
  ? V extends Distinct
    ? never
    : unknown extends ElementOf<V>
      ? V
      : [ElementOf<V>] extends [Data]
          ? V
          : never
  : V

type TableColumn<T extends PgTable> = T['_']['columns'][keyof T['_']['columns']]

/**
 * `config`, for `.onConflictDoNothing()`: Drizzle accepts there any column as target and any SQL as condition, and
 * leaves the condition out without a target. The target columns are of `_table` and the condition is a boolean.
 * Without `config`, `.onConflictDoNothing()` skips any conflict.
 *
 * @example
 * db.insert(t).values(insertValues(t, row)).onConflictDoNothing(conflictDoNothing(t, { target: t.slug }))
 */
function conflictDoNothing<T extends PgTable, W extends SQL>(
  _table: T,
  config: { target: ConflictTarget<T>; where?: ConditionArgument<W>; },
): { target: Array<TableColumn<T>> | TableColumn<T>; where?: SQL; } {
  return config
}

/**
 * `config`, for `.onConflictDoUpdate()`: Drizzle accepts there any column as target, any SQL as conditions, and checks
 * `set` as `.set()` does. The target columns are of `_table`, the conditions are booleans, and `set` is checked as
 * {@link updateSet} checks it.
 *
 * @example
 * const proposed = excluded(t)
 * db.insert(t).values(insertValues(t, row)).onConflictDoUpdate(conflictUpdate(t, {
 *   target: t.slug,
 *   set: { title: proposed.title },
 *   setWhere: ne(t.title, proposed.title),
 * }))
 */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- The type of `.set()`, empty only while `T` is generic.
function conflictUpdate<T extends PgTable, V extends PgUpdateSetSource<T>, W extends SQL, S extends SQL>(
  _table: T,
  config: {
    set: CheckedRow<T, V> & V;
    target: ConflictTarget<T>;
    setWhere?: ConditionArgument<S>;
    targetWhere?: ConditionArgument<W>;
  },
): ConflictUpdate<T, V> {
  return config
}

/**
 * `excluded`, the row whose insertion conflicts, with the columns of `table`, for {@link conflictUpdate}.
 *
 * @example
 * const proposed = excluded(t) // proposed.title renders as "excluded"."title"
 */
function excluded<T extends PgTable>(table: T) {
  return alias(table, 'excluded')
}

/**
 * `values`, a row or rows for `.values()`, whose expressions are checked as {@link updateSet} checks them.
 *
 * @example
 * db.insert(t).values(insertValues(t, { title, createdAt: now() }))
 * db.insert(t).values(insertValues(t, titles.map((title) => ({ title }))))
 */
function insertValues<T extends PgTable, V extends Array<PgInsertValue<T>> | PgInsertValue<T>>(
  _table: T,
  values: CheckedRows<T, V> & V,
): V {
  return values
}

/**
 * `values`, for `.set()`: Drizzle accepts there any SQL expression and any column, whatever the type of the column it
 * sets. An expression must have the type of its column.
 *
 * @example
 * db.update(t).set(updateSet(t, { version: add(t.version, 1), deletedAt: now() }))
 */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- The type of `.set()`, empty only while `T` is generic.
function updateSet<T extends PgTable, V extends PgUpdateSetSource<T>>(
  _table: T,
  values: CheckedRow<T, V> & V,
): V {
  return values
}

export { conflictDoNothing, conflictUpdate, excluded, insertValues, updateSet }
export type { ConflictTarget }
