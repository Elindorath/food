import { plainDate } from 'drizzle-pg-dialect/columns/temporal-columns'

import { createdAtColumn } from './common-columns.ts'
import { primaryKeyConstraint } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { referenceConstraint, tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { Columns, ConfigColumns, Reference, TableOptions } from './table-options.ts'

type SnapshotColumns<TColumns extends Columns> = ReturnType<typeof snapshotColumns> & TColumns

type SnapshotTableOptions<TName extends string, TColumns extends Columns> = TableOptions<TName, TColumns> & {
  // The entity whose state is fixed; with `as_of`, the primary key.
  subject: (table: ConfigColumns<TName, TColumns>) => Reference<TName, TColumns>;
}

/*
 * The state of an entity fixed at a reference date, insert only (`privileges.ts`). Never recomputed: a correction goes into the
 * source and shows in the next snapshot.
 * `export const statementTable = pgSnapshotTable('statement', { … }, { … })`
 */
function pgSnapshotTable<TName extends string, TColumns extends Columns>(
  name: TName,
  columns: TColumns,
  options: SnapshotTableOptions<TName, SnapshotColumns<TColumns>>,
) {
  return withTableKind(
    typedPgTable(name, { ...columns, ...snapshotColumns() }, (self) => {
      const subject = options.subject(self)

      return [
        primaryKeyConstraint([subject.column, self.asOf]),
        referenceConstraint(subject),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'snapshot',
    { comment: options.comment, privileges: options.privileges },
  )
}

// `as_of` is the date the state refers to, `created_at` when it was taken.
function snapshotColumns() {
  return {
    asOf: plainDate('as_of').notNull(),
    ...createdAtColumn(),
  }
}

export {
  pgSnapshotTable,
}
export type {
  SnapshotColumns,
  SnapshotTableOptions,
}
