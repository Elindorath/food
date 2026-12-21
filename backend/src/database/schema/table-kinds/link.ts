import { index } from 'drizzle-orm/pg-core'

import { createdAtColumn, updatedAtColumn } from './common-columns.ts'
import { keepCreatedAtTrigger } from './keep-created-at-trigger.ts'
import { indexName, primaryKeyConstraint } from './object-names.ts'
import { hasUpdatedAt, setUpdatedAtTrigger } from './set-updated-at-trigger.ts'
import { withTableKind } from './table-kind.ts'
import { referenceConstraint, tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { Columns, ConfigColumns, Reference, TableOptions } from './table-options.ts'

type LinkColumns<TColumns extends Columns, TModifiable extends boolean> = ReturnType<typeof createdAtColumn>
  & TColumns
  & (TModifiable extends true ? ReturnType<typeof updatedAtColumn> : unknown)

type LinkTableOptions<TName extends string, TColumns extends Columns, TModifiable extends boolean> = TableOptions<
  TName,
  TColumns
> & {
  // Carries an attribute that can change.
  modifiable: TModifiable;
  // The two sides, which form the primary key.
  sides: (table: ConfigColumns<TName, TColumns>) => [Reference<TName, TColumns>, Reference<TName, TColumns>];
}

/*
 * The primary key serves lookups by the first side; the `(second, first)` index serves those by the second,
 * without reading the table.
 * `export const [userRoleTable, userRoleTriggers] = pgLinkTable('user_role', { … }, { … })`
 */
function pgLinkTable<TName extends string, TColumns extends Columns, TModifiable extends boolean>(
  name: TName,
  columns: TColumns,
  { comment, extraConfig, foreignKeys, modifiable, privileges, sides }: LinkTableOptions<TName, LinkColumns<TColumns, TModifiable>, TModifiable>,
) {
  // TypeScript cannot type the conditional spread.
  const allColumns = {
    ...columns,
    ...createdAtColumn(),
    ...(modifiable && updatedAtColumn()),
  } as LinkColumns<TColumns, TModifiable>

  const table = withTableKind(
    typedPgTable(name, allColumns, (self) => {
      const [first, second] = sides(self)

      return [
        primaryKeyConstraint([first.column, second.column]),
        index(indexName(second.column, first.column)).on(second.column, first.column),
        referenceConstraint(first),
        referenceConstraint(second),
        ...tableOptionsConstraints(self, { extraConfig, foreignKeys }),
      ]
    }),
    'link',
    { comment, privileges },
  )

  const triggers = hasUpdatedAt(table)
    ? [setUpdatedAtTrigger(table), keepCreatedAtTrigger(table)]
    : []

  return [table, triggers] as const
}

export {
  pgLinkTable,
}
export type {
  LinkColumns,
  LinkTableOptions,
}
