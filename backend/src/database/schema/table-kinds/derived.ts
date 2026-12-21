import { updatedAtColumn } from './common-columns.ts'
import { primaryKeyConstraint } from './object-names.ts'
import { hasUpdatedAt, setUpdatedAtTrigger } from './set-updated-at-trigger.ts'
import { withTableKind } from './table-kind.ts'
import { tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { ExtraConfigColumn } from 'drizzle-orm/pg-core'

import type { Columns, ConfigColumns, NonEmpty, TableOptions } from './table-options.ts'

type DerivedColumns<TColumns extends Columns, TUpdatedAt extends boolean> = TColumns
  & (TUpdatedAt extends true ? ReturnType<typeof updatedAtColumn> : unknown)

type DerivedTableOptions<TName extends string, TColumns extends Columns, TUpdatedAt extends boolean> = TableOptions<
  TName,
  TColumns
> & {
  // Names the source, the write path (trigger, same code, worker) and the rebuild script.
  comment: string;
  // The key of what the table summarizes.
  key: (table: ConfigColumns<TName, TColumns>) => NonEmpty<ExtraConfigColumn>;
  // Only when something reads it.
  updatedAt: TUpdatedAt;
}

/*
 * Computed from other tables and written only from their writes. Rebuild-able from the source at any time.
 * `export const [balanceTable, balanceTriggers] = pgDerivedTable('balance', { … }, { … })`
 */
function pgDerivedTable<TName extends string, TColumns extends Columns, TUpdatedAt extends boolean>(
  name: TName,
  columns: TColumns,
  options: DerivedTableOptions<TName, DerivedColumns<TColumns, TUpdatedAt>, TUpdatedAt>,
) {
  // TypeScript cannot type the conditional spread.
  const allColumns = {
    ...columns,
    ...(options.updatedAt && updatedAtColumn()),
  } as DerivedColumns<TColumns, TUpdatedAt>

  const table = withTableKind(
    typedPgTable(name, allColumns, (self) => {
      return [
        primaryKeyConstraint(options.key(self)),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'derived',
    { comment: options.comment, privileges: options.privileges },
  )

  const triggers = hasUpdatedAt(table) ? [setUpdatedAtTrigger(table)] : []

  return [table, triggers] as const
}

export {
  pgDerivedTable,
}
export type {
  DerivedColumns,
  DerivedTableOptions,
}
