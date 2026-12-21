import { is } from 'drizzle-orm'
import { PgColumn } from 'drizzle-orm/pg-core'

import { assertIdentifier, assertOneOf, fail, isRecord } from './definition-checks.ts'

import type { PgTable } from 'drizzle-orm/pg-core'

// A constraint `WITHOUT OVERLAPS`, by column names.
type WithoutOverlaps = {
  readonly columns: readonly string[];
  readonly constraint: 'primary key' | 'unique';
  readonly name: string;
  readonly period: string;
}

type WithoutOverlapsOptions = {

  /*
   * Two rows equal on these columns cannot have overlapping periods. Compared with `=` by a GiST index, which needs
   * the `btree_gist` extension for scalar types.
   */
  readonly columns: readonly PgColumn[];
  readonly constraint: 'primary key' | 'unique';
  readonly name: string;
  // A range or multirange column.
  readonly period: PgColumn;
}

// Registered, so that every copy of this module reads the constraints the others declared.
const WITHOUT_OVERLAPS = Symbol.for('drizzle-pg-extended:withoutOverlaps')

const CONSTRAINTS: ReadonlySet<string> = new Set(['primary key', 'unique'])

function assertColumnOf(table: PgTable, column: unknown, label: string): asserts column is PgColumn {
  if (!is(column, PgColumn) || column.table !== table) {
    fail(label, 'must be a column of the table')
  }
}

function assertColumnsOf(table: PgTable, columns: unknown, label: string): asserts columns is unknown[] {
  if (!Array.isArray(columns) || columns.length === 0) {
    fail(label, 'must list at least one column')
  }

  for (const column of columns as unknown[]) {
    assertColumnOf(table, column, label)
  }
}

function hasWithoutOverlaps(table: PgTable): table is PgTable & { readonly [WITHOUT_OVERLAPS]: readonly WithoutOverlaps[]; } {
  return Object.hasOwn(table, WITHOUT_OVERLAPS)
}

function readWithoutOverlaps(table: PgTable): readonly WithoutOverlaps[] {
  return hasWithoutOverlaps(table) ? table[WITHOUT_OVERLAPS] : []
}

function validateOptions(table: PgTable, options: unknown) {
  if (!isRecord(options)) {
    fail('withoutOverlaps', 'options must be an object')
  }

  assertIdentifier(options.name, 'withoutOverlaps name')

  const label = `withoutOverlaps('${options.name}')`

  assertOneOf(options.constraint, CONSTRAINTS, `${label} constraint`)

  assertColumnsOf(table, options.columns, `${label} columns`)
  assertColumnOf(table, options.period, `${label} period`)

  if (options.columns.includes(options.period)) {
    fail(`${label} period`, 'must not be one of the columns')
  }
}

/**
 * A primary key or unique constraint whose last column is a period that cannot overlap, which Drizzle cannot express
 * (`WITHOUT OVERLAPS`, PostgreSQL 18). Written into migrations by `drizzle-pg-extended`, which then requires
 * `pgExtension('btree_gist')`. Leave the key out of the Drizzle table.
 * `withoutOverlaps(roomRate, { constraint: 'primary key', name: 'room_rate_pkey', columns: [roomRate.roomId], period: roomRate.valid })`
 */
function withoutOverlaps<TTable extends PgTable>(table: TTable, options: WithoutOverlapsOptions): TTable {
  validateOptions(table, options)

  const known = readWithoutOverlaps(table)

  if (known.some(({ name }) => {
    return name === options.name
  })) {
    fail(`withoutOverlaps('${options.name}')`, 'is declared twice on the table')
  }

  const definition: WithoutOverlaps = Object.freeze({
    name: options.name,
    columns: Object.freeze(options.columns.map(({ name }) => {
      return name
    })),
    constraint: options.constraint,
    period: options.period.name,
  })

  Object.assign(table, { [WITHOUT_OVERLAPS]: Object.freeze([...known, definition]) })

  return table
}

export { readWithoutOverlaps, withoutOverlaps }
export type { WithoutOverlaps, WithoutOverlapsOptions }
