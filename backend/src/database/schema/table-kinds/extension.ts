import { foreignKey } from 'drizzle-orm/pg-core'

import { updatedAtColumn } from './common-columns.ts'
import { foreignKeyName, primaryKeyConstraint } from './object-names.ts'
import { setUpdatedAtTrigger } from './set-updated-at-trigger.ts'
import { withTableKind } from './table-kind.ts'
import { tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { ColumnReference, Columns, ConfigColumns, TableOptions } from './table-options.ts'

export type ExtensionTableOptions<TName extends string, TColumns extends Columns> = TableOptions<TName, TColumns> & {

  /*
   * Becomes the primary key, which makes the relation 1:1; the foreign key cascades.
   * Declare the column without `.primaryKey()`.
   */
  parent: (table: ConfigColumns<TName, TColumns>) => ColumnReference<TName, TColumns>;
}

/*
 * Attributes of an entity, written apart from it.
 * `export const [userSettingsTable, userSettingsTriggers] = pgExtensionTable('user_settings', { … }, { … })`
 */
export function pgExtensionTable<TName extends string, TColumns extends Columns>(
  name: TName,
  columns: TColumns,
  options: ExtensionTableOptions<TName, ReturnType<typeof updatedAtColumn> & TColumns>,
) {
  const table = withTableKind(
    typedPgTable(name, { ...columns, ...updatedAtColumn() }, (self) => {
      const { column, references } = options.parent(self)

      return [
        primaryKeyConstraint([column]),
        foreignKey({ name: foreignKeyName(column), columns: [column], foreignColumns: [references] }).onDelete('cascade'),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'extension',
    { comment: options.comment, privileges: options.privileges },
  )

  return [table, [setUpdatedAtTrigger(table)]] as const
}
