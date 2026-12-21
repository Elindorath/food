import { getTableColumns } from 'drizzle-orm'
import { foreignKey, index, pgTable } from 'drizzle-orm/pg-core'

import { foreignKeyName, indexName } from './object-names.ts'

import type { BuildColumns, BuildExtraConfigColumns, Column } from 'drizzle-orm'
import type {
  AnyPgColumn,
  ExtraConfigColumn,
  PgColumnBuilderBase,
  PgTableExtraConfigValue,
  UpdateDeleteAction,
} from 'drizzle-orm/pg-core'
import type { SetFieldType } from 'type-fest'

import type { TablePrivileges } from './privileges.ts'

type AnyIndexedForeignKey = {
  columns: [ExtraConfigColumn];
  onDelete: UpdateDeleteAction;
  references: [AnyPgColumn];
  // `false` when another index already starts with these columns.
  index?: boolean;
}

type AnyReference = { column: ExtraConfigColumn; onDelete: UpdateDeleteAction; references: AnyPgColumn; }

/** A column of the table and the column it references. */
type ColumnReference<TName extends string, TColumns extends Columns> = {
  [K in keyof TColumns]: {
    column: ConfigColumns<TName, TColumns>[K];
    references: ReferencedColumn<ConfigColumns<TName, TColumns>[K]>;
  }
}[keyof TColumns]

type Columns = { [key: string]: PgColumnBuilderBase; }

/**
 * Columns of `extraConfig`: Drizzle gives them the index methods of `ExtraConfigColumn`, and types none of their data.
 * Each has here the type of its table column, so checks and index conditions are typed.
 */
type ConfigColumns<TName extends string, TColumns extends Columns> = {
  [K in keyof TColumns]: BuildColumns<TName, TColumns, 'pg'>[K] & ExtraConfigColumn
}

/** The column of a single-column foreign key and the column it references. */
type ForeignKeyColumns<TName extends string, TColumns extends Columns> = {
  [K in keyof TColumns]: {
    columns: [ConfigColumns<TName, TColumns>[K]];
    references: [ReferencedColumn<ConfigColumns<TName, TColumns>[K]>];
  }
}[keyof TColumns]

type IndexedForeignKey<TName extends string, TColumns extends Columns> = AnyIndexedForeignKey
  & ForeignKeyColumns<TName, TColumns>

type NonEmpty<T> = [T, ...T[]]

// A single-column foreign key whose index is provided by the table's key.
type Reference<TName extends string, TColumns extends Columns> = AnyReference
  & ColumnReference<TName, TColumns>

/** A column of another table that `C` can reference: Postgres requires compatible types, here the same column type. */
type ReferencedColumn<C extends Column> = AnyPgColumn & { _: Pick<C['_'], 'columnType' | 'data'>; }

// Options every table factory accepts.
type TableOptions<TName extends string, TColumns extends Columns> = {
  // Description of the table, after its category in the table comment.
  comment?: string;
  // Anything else the third argument of `pgTable` takes: checks, indexes.
  extraConfig?: (table: ConfigColumns<TName, TColumns>) => PgTableExtraConfigValue[];
  foreignKeys?: (table: ConfigColumns<TName, TColumns>) => Array<IndexedForeignKey<TName, TColumns>>;
  // The privileges of each role, when they differ from those of the kind (`privileges.ts`).
  privileges?: TablePrivileges;
}

function foreignKeyConstraints(foreignKeys: AnyIndexedForeignKey[] = []) {
  return foreignKeys.flatMap(({ columns, index: indexed = true, onDelete, references }) => {
    return [
      foreignKey({ name: foreignKeyName(...columns), columns, foreignColumns: references }).onDelete(onDelete),
      ...(indexed ? [index(indexName(...columns)).on(...columns)] : []),
    ]
  })
}

// Also takes a table column, which `foreignKey` accepts as well.
function referenceConstraint({ column, onDelete, references }: SetFieldType<AnyReference, 'column', AnyPgColumn>) {
  return foreignKey({ name: foreignKeyName(column), columns: [column], foreignColumns: [references] }).onDelete(onDelete)
}

function tableOptionsConstraints<TTable>(
  self: TTable,
  {
    extraConfig,
    foreignKeys,
  }: {
    extraConfig?: ((table: TTable) => PgTableExtraConfigValue[]) | undefined;
    foreignKeys?: ((table: TTable) => AnyIndexedForeignKey[]) | undefined;
  },
) {
  return [...foreignKeyConstraints(foreignKeys?.(self)), ...(extraConfig?.(self) ?? [])]
}

function toIndexedForeignKey<TName extends string, TColumns extends Columns>(
  { column, onDelete, references }: Reference<TName, TColumns>,
  isIndexed: boolean,
): IndexedForeignKey<TName, TColumns> {
  return { columns: [column], index: isIndexed, onDelete, references: [references] }
}

/**
 * `pgTable`, its `extraConfig` given the columns as {@link ConfigColumns} types them. Drizzle's `ExtraConfigColumn`
 * has a `getSQLType()` that calls itself: each column's answers with its table column's.
 */
function typedPgTable<TName extends string, TColumns extends Columns>(
  name: TName,
  columns: TColumns,
  extraConfig: (self: ConfigColumns<TName, TColumns>) => PgTableExtraConfigValue[],
) {
  // Drizzle builds the extra config once the table exists.
  const table = pgTable(name, columns, (self: BuildExtraConfigColumns<TName, TColumns, 'pg'>) => {
    for (const [key, column] of Object.entries<ExtraConfigColumn>(self)) {
      const tableColumn = getTableColumns(table)[key]

      if (tableColumn !== undefined) {
        Object.defineProperty(column, 'getSQLType', { configurable: true, value: () => {
          return tableColumn.getSQLType()
        } })
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Each column is built from its table column's builder: it has that column's data type.
    return extraConfig(self as ConfigColumns<TName, TColumns>)
  })

  return table
}

export {
  foreignKeyConstraints,
  referenceConstraint,
  tableOptionsConstraints,
  toIndexedForeignKey,
  typedPgTable,
}
export type {
  ColumnReference,
  Columns,
  ConfigColumns,
  ForeignKeyColumns,
  IndexedForeignKey,
  NonEmpty,
  Reference,
  ReferencedColumn,
  TableOptions,
}
