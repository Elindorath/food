import { foreignKey } from 'drizzle-orm/pg-core'

import { foreignKeyName, primaryKeyConstraint } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { foreignKeyConstraints, typedPgTable } from './table-options.ts'

import type { AnyPgColumn, ExtraConfigColumn } from 'drizzle-orm/pg-core'
import type { Except } from 'type-fest'

import type { Columns, ConfigColumns, ForeignKeyColumns, ReferencedColumn, TableOptions } from './table-options.ts'

type ComponentKey<TName extends string, TColumns extends Columns> = {
  [K in keyof TColumns]: {
    root: ConfigColumns<TName, TColumns>[K];
    rootReference: ReferencedColumn<ConfigColumns<TName, TColumns>[K]>;
  }
}[keyof TColumns] & {
  root: ExtraConfigColumn;
  rootReference: AnyPgColumn;
  // A position, or the key of the other side. Omitted for a component of cardinality 1, keyed by its root alone.
  key?: ExtraConfigColumn;
}

type ComponentTableOptions<TName extends string, TColumns extends Columns> = Except<
  TableOptions<TName, TColumns>,
  'foreignKeys'
> & {
  // The primary key `(root, key)`, or `(root)`; the foreign key to the root cascades.
  key: (table: ConfigColumns<TName, TColumns>) => ComponentKey<TName, TColumns>;
  // Foreign keys to anything but the root, always `on delete restrict`.
  foreignKeys?: (table: ConfigColumns<TName, TColumns>) => Array<ForeignKeyColumns<TName, TColumns> & { index?: boolean; }>;
}

/*
 * Written only through its root, in the same transaction. No id and no timestamps: the root's version and
 * timestamps cover the whole aggregate.
 */
function pgComponentTable<TName extends string, TColumns extends Columns>(
  name: TName,
  columns: TColumns,
  { comment, extraConfig, foreignKeys, key, privileges }: ComponentTableOptions<TName, TColumns>,
) {
  return withTableKind(
    typedPgTable(name, columns, (self) => {
      const { key: rowKey, root, rootReference } = key(self)

      return [
        primaryKeyConstraint(rowKey === undefined ? [root] : [root, rowKey]),
        foreignKey({ name: foreignKeyName(root), columns: [root], foreignColumns: [rootReference] }).onDelete('cascade'),
        ...foreignKeyConstraints(foreignKeys?.(self).map((foreignKeyColumn) => {
          return { ...foreignKeyColumn, onDelete: 'restrict' }
        })),
        ...(extraConfig?.(self) ?? []),
      ]
    }),
    'component',
    { comment, privileges },
  )
}

export {
  pgComponentTable,
}
export type {
  ComponentKey,
  ComponentTableOptions,
}
