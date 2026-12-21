import { getTableColumns } from 'drizzle-orm'
import { instantRange, plainDateRange } from 'drizzle-pg-dialect/columns/range-columns'
import { withoutOverlaps } from 'drizzle-pg-extended'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { createdAtColumn } from './common-columns.ts'
import { objectName, primaryKeyConstraint } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { referenceConstraint, tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { BuildColumns } from 'drizzle-orm'
import type { UpdateDeleteAction } from 'drizzle-orm/pg-core'

import type { Columns, ConfigColumns, ReferencedColumn, TableOptions } from './table-options.ts'

type Period = 'date' | 'instant'

type PeriodColumns = {
  date: ReturnType<typeof dateTemporalColumns>;
  instant: ReturnType<typeof instantTemporalColumns>;
}

type ReferencedColumns = {
  false: object;
  true: ReturnType<typeof identityColumn>;
}

// A column of the table and the column it references. Typed by the table columns, which the config columns extend.
type SubjectReference<TName extends string, TColumns extends Columns> = {
  [K in keyof TColumns]: {
    column: BuildColumns<TName, TColumns, 'pg'>[K];
    onDelete: UpdateDeleteAction;
    references: ReferencedColumn<BuildColumns<TName, TColumns, 'pg'>[K]>;
  }
}[keyof TColumns]

type TemporalColumns<TColumns extends Columns, TPeriod extends Period, TReferenced extends boolean> = PeriodColumns[TPeriod]
  & ReferencedColumns[`${TReferenced}`]
  & TColumns

type TemporalTableOptions<
  TName extends string,
  TColumns extends Columns,
  TPeriod extends Period,
  TReferenced extends boolean
> = TableOptions<TName, TColumns> & {
  // `valid` is a `daterange` or a `tstzrange`.
  period: TPeriod;
  // Another table references one period: the table keeps an `id` primary key, and `(subject, valid)` is unique.
  referenced: TReferenced;
  // The entity the value belongs to: two of its periods cannot overlap.
  subject: (table: BuildColumns<TName, TColumns, 'pg'>) => SubjectReference<TName, TColumns>;
}

function dateTemporalColumns() {
  return {
    valid: plainDateRange('valid').notNull(),
    ...createdAtColumn(),
  }
}

// Whether the columns include `identityColumn()`, added when `referenced` is.
function hasId<TName extends string>(self: object): self is ConfigColumns<TName, ReturnType<typeof identityColumn>> {
  return 'id' in self
}

function identityColumn() {
  return { id: buildIdentity() }
}

function instantTemporalColumns() {
  return {
    valid: instantRange('valid').notNull(),
    ...createdAtColumn(),
  }
}

// Typed by key, so that indexing them with a type parameter keeps the column types.
const periodColumns: { [K in Period]: () => PeriodColumns[K] } = {
  date: dateTemporalColumns,
  instant: instantTemporalColumns,
}

const referencedColumns: { [K in keyof ReferencedColumns]: () => ReferencedColumns[K] } = {
  true: identityColumn,
  false: () => {
    return {}
  },
}

/*
 * A value that applies over a period. A change closes the current period and inserts a new one.
 * Two periods of a subject cannot overlap: the key `(subject, valid WITHOUT OVERLAPS)` is the primary key, or a unique
 * constraint beside an `id` primary key. Its GiST index also serves the subject's foreign key.
 * `export const hotelRateTable = pgTemporalTable('hotel_rate', { … }, { … })`
 */
function pgTemporalTable<
  TName extends string,
  TColumns extends Columns,
  TPeriod extends Period,
  TReferenced extends boolean
>(
  name: TName,
  columns: TColumns,
  options: TemporalTableOptions<TName, TemporalColumns<TColumns, TPeriod, TReferenced>, TPeriod, TReferenced>,
) {
  const { referenced } = options

  const allColumns: TemporalColumns<TColumns, TPeriod, TReferenced> = {
    ...referencedColumns[`${referenced}`](),
    ...periodColumns[options.period](),
    ...columns,
  }

  const table = withTableKind(
    typedPgTable(name, allColumns, (self) => {
      return [
        ...(hasId<TName>(self) ? [primaryKeyConstraint([self.id])] : []),
        referenceConstraint(options.subject(self)),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'temporal',
    { comment: options.comment, privileges: options.privileges },
  )

  const tableColumns = getTableColumns(table)
  const subject = options.subject(tableColumns).column
  const { valid } = tableColumns

  return withoutOverlaps(
    table,
    referenced
      ? { name: objectName('uq', table, subject.name, 'valid'), columns: [subject], constraint: 'unique', period: valid }
      : { name: objectName('pk', table), columns: [subject], constraint: 'primary key', period: valid },
  )
}

export {
  pgTemporalTable,
}
export type {
  TemporalColumns,
  TemporalTableOptions,
}
