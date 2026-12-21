import { buildTimestamp } from '../column-helpers/build-timestamp.ts'

import { primaryKeyConstraint } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { ExtraConfigColumn } from 'drizzle-orm/pg-core'

import type { Columns, ConfigColumns, NonEmpty, TableOptions } from './table-options.ts'

export type ReferenceTableOptions<TName extends string, TColumns extends Columns> = TableOptions<TName, TColumns> & {
  // A stable natural key (ISO code), or the `buildIdentity()` column.
  key: (table: ConfigColumns<TName, TColumns>) => NonEmpty<ExtraConfigColumn>;
}

// Reference data. A referenced value is retired, never deleted.
export function pgReferenceTable<TName extends string, TColumns extends Columns>(
  name: TName,
  columns: TColumns,
  options: ReferenceTableOptions<TName, ReturnType<typeof referenceColumns> & TColumns>,
) {
  return withTableKind(
    typedPgTable(name, { ...columns, ...referenceColumns() }, (self) => {
      return [
        primaryKeyConstraint(options.key(self)),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'reference',
    { comment: options.comment, privileges: options.privileges },
  )
}

function referenceColumns() {
  return { retiredAt: buildTimestamp('retired_at') }
}
