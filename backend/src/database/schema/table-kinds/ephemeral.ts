import { sql } from 'drizzle-orm'
import { index } from 'drizzle-orm/pg-core'
import { add } from 'drizzle-pg-dialect/arithmetic/arithmetic'
import { sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { lt } from 'drizzle-pg-dialect/comparison/comparison'
import { count } from 'drizzle-pg-dialect/count/count'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { intervalLiteral } from 'drizzle-pg-dialect/interval/interval'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { now } from 'drizzle-pg-dialect/now/now'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'

import { buildIdentity } from '../column-helpers/build-identity.ts'
import { buildTimestamp } from '../column-helpers/build-timestamp.ts'
import { withDefault } from '../column-helpers/with-default.ts'

import { createdAtColumn, traceIdColumn } from './common-columns.ts'
import { indexName, objectName, primaryKeyConstraint } from './object-names.ts'
import { partialIndexCondition } from './partial-index-condition.ts'
import { withTableKind } from './table-kind.ts'
import { tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { PgColumn, PgDatabase, PgQueryResultHKT, PgTable } from 'drizzle-orm/pg-core'

import type { Columns, TableOptions } from './table-options.ts'

type EphemeralColumns<TColumns extends Columns, TQueue extends boolean> = ReturnType<typeof ephemeralColumns>
  & TColumns
  & (TQueue extends true ? ReturnType<typeof queueColumns> : unknown)

type EphemeralTableOptions<TName extends string, TColumns extends Columns, TQueue extends boolean> = TableOptions<
  TName,
  TColumns
> & {
  // Sets the default of `expires_at`.
  lifetime: Temporal.Duration;

  /*
   * Rows are processed: adds `processed_at`, `locked_until`, `trace_id` and a partial index on the rows still to
   * process.
   * The purge keeps the rows not processed yet.
   */
  queue: TQueue;
}

function ephemeralColumns(lifetime: Temporal.Duration) {
  return {
    id: buildIdentity(),
    ...createdAtColumn(),
    expiresAt: withDefault(buildTimestamp('expires_at').notNull(), add(now(), intervalLiteral(lifetime))),
  }
}

// Operating data, deleted by `purgeExpiredRows()` once `expires_at` is past and, in a queue, once processed.
function pgEphemeralTable<TName extends string, TColumns extends Columns, TQueue extends boolean>(
  name: TName,
  columns: TColumns,
  options: EphemeralTableOptions<TName, EphemeralColumns<TColumns, TQueue>, TQueue>,
) {
  const { lifetime, queue } = options

  // TypeScript cannot type the conditional spread.
  const allColumns = {
    ...ephemeralColumns(lifetime),
    ...(queue && queueColumns()),
    ...columns,
  } as EphemeralColumns<TColumns, TQueue>

  return withTableKind(
    typedPgTable(name, allColumns, (self) => {
      return [
        primaryKeyConstraint([self.id]),
        queue
          ? index(indexName(self.expiresAt))
              .on(self.expiresAt)
              .where(partialIndexCondition(isNotNull(sql.identifier('processed_at'))))
          : index(indexName(self.expiresAt)).on(self.expiresAt),
        ...(queue
          ? [
              index(objectName('ix', self.id.table, 'pending'))
                .on(self.createdAt)
                .where(partialIndexCondition(isNull(sql.identifier('processed_at')))),
            ]
          : []),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'ephemeral',
    { comment: options.comment, privileges: options.privileges },
  )
}

/*
 * A consumer leases a batch with `for update skip locked` and sets `locked_until`, processes it outside any
 * transaction, then sets `processed_at`. Once the lease is past, another consumer can take the rows.
 * `trace_id` carries the trace context of the request that queued the row to its consumer.
 */
function queueColumns() {
  /* eslint-disable perfectionist/sort-objects -- The order of the columns is the order of the table. */
  return {
    processedAt: buildTimestamp('processed_at'),
    lockedUntil: buildTimestamp('locked_until'),
    ...traceIdColumn(),
  }
  /* eslint-enable perfectionist/sort-objects */
}

const PURGE_BATCH_SIZE = 1_000

// `processedAt` only in a queue.
type ExpiringTable = PgTable & { expiresAt: PgColumn; id: PgColumn; processedAt?: PgColumn; }

type QueueTable = PgTable & { expiresAt: PgColumn; processedAt: PgColumn; }

// Queue rows past `expires_at` and still not processed: the purge keeps them, the caller raises an alert.
function countExpiredPendingRows(database: PgDatabase<PgQueryResultHKT>, table: QueueTable) {
  return database
    .select({ rows: count() })
    .from(table)
    .where(queryCondition(and(isNull(table.processedAt), lt(table.expiresAt, now()))))
}

/*
 * `skip locked`: the purge never waits for a transaction writing one of these rows.
 * A lease is not a lock: in a queue, only `processed_at` protects a row.
 */
function deleteExpiredBatch(database: Pick<PgDatabase<PgQueryResultHKT>, 'delete' | 'select'>, table: ExpiringTable, batchSize: number) {
  const expired = database
    .select({ id: table.id })
    .from(table)
    .where(
      queryCondition(
        and(
          lt(table.expiresAt, now()),
          table.processedAt === undefined ? undefined : isNotNull(table.processedAt),
        ),
      ),
    )
    .orderBy(sortKeys(table.expiresAt))
    .limit(batchSize)
    .for('update', { skipLocked: true })

  return database.delete(table).where(queryCondition(eqAny(table.id, expired))).returning({ id: table.id })
}

/*
 * Each batch is its own transaction unless `database` is one, so locks are held for one batch only.
 * Returns the number of rows deleted.
 */
async function purgeExpiredRows(database: PgDatabase<PgQueryResultHKT>, table: ExpiringTable, batchSize = PURGE_BATCH_SIZE): Promise<number> {
  const { length: deleted } = await deleteExpiredBatch(database, table, batchSize)

  return (deleted === batchSize) ? deleted + await purgeExpiredRows(database, table, batchSize) : deleted
}

export {
  countExpiredPendingRows,
  deleteExpiredBatch,
  pgEphemeralTable,
  purgeExpiredRows,
}
export type {
  EphemeralColumns,
  EphemeralTableOptions,
}
