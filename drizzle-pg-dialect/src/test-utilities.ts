import { drizzle } from 'drizzle-orm/node-postgres'
import {
  integer,
  interval,
  jsonb,
  numeric,
  PgDialect,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
import { Client } from 'pg'

import { decimal } from './columns/decimal-columns.ts'
import { instantRange, plainDateRange } from './columns/range-columns.ts'
import {
  duration,
  instant,
  plainDate,
  plainTime,
  timeZoneId,
} from './columns/temporal-columns.ts'

import type { SQL } from 'drizzle-orm'
import type { QueryArrayResult } from 'pg'

const mood = pgEnum('mood', ['happy', 'sad'])

const recipe = pgTable('recipe', {
  id: integer().primaryKey(),
  authorId: integer('author_id'),
  title: text().notNull(),
  subtitle: text(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull(),
  deletedAt: timestamp('deleted_at', { mode: 'date' }),
  price: numeric(),
  mood: mood(),
  tags: text().array().notNull(),
  metadata: jsonb(),
})

/** Custom columns of the schema. */
const event = pgTable('event', {
  id: integer().primaryKey(),
  startsAt: instant('starts_at').notNull(),
  day: plainDate(),
  length: duration('length'),
  timeZone: timeZoneId('time_zone'),
  period: plainDateRange(),
  quantity: decimal('quantity'),
})

const schedule = pgTable('schedule', {
  id: integer().primaryKey(),
  startsAt: instant('starts_at').notNull(),
  endsAt: instant('ends_at'),
  day: plainDate().notNull(),
  opensAt: plainTime('opens_at'),
  length: duration('length').notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull(),
  pause: interval(),
  dayCount: integer('day_count').notNull(),
  period: plainDateRange().notNull(),
  slot: instantRange('slot').notNull(),
  rate: decimal('rate').notNull(),
})

const oneHour = Temporal.Duration.from({ hours: 1 })

const dialect = new PgDialect()

/** `true` only when each type is assignable to the other. */
type Equal<A, B> = [A] extends [B]
  ? [B] extends [A]
      ? true
      : false
  : false

/** A node-postgres client that never connects: each query returns the rows `rows` resolves to. */
class FakeClient extends Client {

  readonly #rows: Promise<unknown[][]>

  public constructor(rows: Promise<unknown[][]>) {
    super()
    this.#rows = rows
  }

  public override async query(): Promise<QueryArrayResult> {
    return { command: '', fields: [], oid: 0, rowCount: null, rows: await this.#rows }
  }

}

/**
 * Database whose queries all return `rows`.
 * Values must be given as node-postgres delivers them with the type parsers set by Drizzle.
 */
function databaseReturning(rows: unknown[][]) {
  return drizzle({ client: new FakeClient(Promise.resolve(rows)) })
}

/** SQL text and parameters, as sent to PostgreSQL. */
function render(expression: SQL): { parameters: unknown[]; text: string; } {
  const query = dialect.sqlToQuery(expression)

  return { parameters: query.params, text: query.sql }
}

export { databaseReturning, event, FakeClient, mood, oneHour, recipe, render, schedule }
export type { Equal }
