import { sql } from 'drizzle-orm'
import { integer, text } from 'drizzle-orm/pg-core'
import { now } from 'drizzle-pg-dialect/now/now'

import { buildTimestamp } from '../column-helpers/build-timestamp.ts'
import { withDefault } from '../column-helpers/with-default.ts'

function createdAtColumn() {
  return { createdAt: withDefault(buildTimestamp('created_at').notNull(), now()) }
}

/*
 * The trace of the request that wrote the row, set by `Transactions.write`.
 * A transaction without trace, or a connection that has served a transaction, reads `''`: `nullif` makes it `null`.
 */
function traceIdColumn() {
  return { traceId: withDefault(text('trace_id'), sql`nullif(current_setting('app.trace_id', true), '')`) }
}

// Written by the `setUpdatedAtTrigger()` trigger, which the table must export.
function updatedAtColumn() {
  return { updatedAt: withDefault(buildTimestamp('updated_at').notNull(), now()) }
}

/*
 * Optimistic locking. An aggregate root increments it on every save, so its `updated_at` trigger fires
 * even when only its components changed.
 */
function versionColumn() {
  return { version: integer('version').notNull().default(1) }
}

export {
  createdAtColumn,
  traceIdColumn,
  updatedAtColumn,
  versionColumn,
}
