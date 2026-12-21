import { getTableColumns, getTableName, sql } from 'drizzle-orm'
import { customType, getTableConfig, index, text } from 'drizzle-orm/pg-core'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { jsonValueDecoder } from 'drizzle-pg-dialect/expression/expression'
import { parseJson } from 'drizzle-pg-dialect/parse-json/parse-json'
import { pgFunction, pgTrigger } from 'drizzle-pg-extended'

import { buildIdentity } from '../column-helpers/build-identity.ts'
import { withDefault } from '../column-helpers/with-default.ts'

import { rootColumnOf } from './aggregate-root.ts'
import { checkConstraint } from './check-constraint.ts'
import { createdAtColumn, traceIdColumn } from './common-columns.ts'
import { checkName, indexName, primaryKeyConstraint } from './object-names.ts'
import { withTableKind } from './table-kind.ts'
import { typedPgTable } from './table-options.ts'

import type { Column, SQL, Table } from 'drizzle-orm'
import type { AnyPgColumn, PgColumnBuilderBase, PgTable } from 'drizzle-orm/pg-core'

import type { AggregateRoot } from './aggregate-root.ts'
import type { TablePrivileges } from './privileges.ts'

const SERIAL_TYPES: { [serial: string]: string; } = { bigserial: 'bigint', serial: 'integer', smallserial: 'smallint' }

/** Row of `T` as `old_row` holds it: without its columns among `E`. */
type CapturedRow<T extends Table, E> = Omit<T['$inferSelect'], ExcludedKey<T, E>>

/** Keys of the columns of `T` that are among `E`. */
type ExcludedKey<T extends Table, E> = {
  [K in keyof T['_']['columns']]: T['_']['columns'][K] extends E ? K : never
}[keyof T['_']['columns']]

type JsonRow = { [name: string]: unknown; }

/** `old_row` of the history of `S`: its row, with the rows of each component among `C` under the component's table name. */
type OldRow<S extends Table, C extends Table, E> = CapturedRow<S, E> & {
  [T in C as T['_']['name']]: Array<CapturedRow<T, E>>
}

// The keys of a JSON row are column names. Columns absent from the JSON are left out.
function capturedRowDecoder(table: Table, excluded: readonly Column[]): (row: JsonRow) => JsonRow {
  const columns = Object.entries(getTableColumns(table) as { [key: string]: Column; })
    .filter(([, column]) => {
      return !excluded.includes(column)
    })
    .map(([key, column]) => {
      return { name: column.name, decode: jsonValueDecoder(column), key }
    })

  return (row) => {
    return Object.fromEntries(columns.filter(({ name }) => {
      return Object.hasOwn(row, name)
    }).map(({ name, decode, key }) => {
      return [key, decode(row[name])]
    }))
  }
}

function isJsonRow(value: unknown): value is JsonRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Decodes each value as its column does, from its JSON representation (`parseJson`).
function oldRowColumn<TSource extends Table, TComponents extends readonly PgTable[], TExcluded extends readonly AnyPgColumn[]>(
  source: TSource,
  components: TComponents,
  excluded: TExcluded,
) {
  type Data = OldRow<TSource, TComponents[number], TExcluded[number]>

  const decodeRoot = capturedRowDecoder(source, excluded)
  const decodeComponents = components.map((component) => {
    const name = getTableName(component)
    const decode = capturedRowDecoder(component, excluded)

    return (row: JsonRow) => {
      const componentRows = row[name]

      if (!Array.isArray(componentRows) || !componentRows.every(isJsonRow)) {
        throw new Error(`old_row.${name} is not an array of rows`)
      }

      return [name, componentRows.map((componentRow) => {
        return decode(componentRow)
      })] as const
    }
  })

  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: Data; driverData: unknown; }>({
    dataType: () => {
      return 'jsonb'
    },
    fromDriver: (value) => {
      const row = typeof value === 'string' ? parseJson(value) : value

      if (!isJsonRow(row)) {
        throw new Error('old_row is not a JSON object')
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Each value is decoded by its column, so it has the type of its column.
      return { ...decodeRoot(row), ...Object.fromEntries(decodeComponents.map((decode) => {
        return decode(row)
      })) } as Data
    },
  })('old_row').notNull()
}

// The type of the source's key, without its default or identity.
function sourceIdColumn<TKey extends AnyPgColumn>(name: string, key: TKey) {
  const sqlType = key.getSQLType()

  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: TKey['_']['data']; driverData: unknown; }>({
    dataType: () => {
      return SERIAL_TYPES[sqlType] ?? sqlType
    },
    fromDriver: (value) => {
      return key.mapFromDriverValue(value)
    },
    toDriver: (value) => {
      return key.mapToDriverValue(value)
    },
  })(name).notNull()
}

const OPERATIONS = ['UPDATE', 'DELETE'] as const

// What a history records: the rows of `source` and of its `components`, without the `excluded` columns.
type Capture = {
  components: Component[];
  excluded: readonly AnyPgColumn[];
  source: AggregateRoot;
}

type Component = {
  orderBy: AnyPgColumn[];
  // Its foreign key to the root.
  rootColumn: AnyPgColumn;
  table: PgTable;
}

type HistoryCapture = {
  components: string[];
  source: string;
}

type HistoryTable = PgTable & { oldRow: AnyPgColumn; operation: AnyPgColumn; sourceId: AnyPgColumn; }

type HistoryTableOptions<
  TComponents extends readonly PgTable[] = readonly PgTable[],
  TExcluded extends readonly AnyPgColumn[] = readonly AnyPgColumn[]
> = {
  comment?: string;
  // When `source` is an aggregate root, its components. Its history then holds the whole aggregate.
  components?: TComponents;
  // Columns of the source or of its components left out of `old_row`: personal data, secrets.
  excluded?: TExcluded;
  // The privileges of each role, when they differ from those of the kind (`privileges.ts`).
  privileges?: TablePrivileges;
}

// `sourceIdName` holds the source row's id. It has no foreign key: the history outlives the source row.
function historyColumns<TKey extends AnyPgColumn, TOldRow extends PgColumnBuilderBase>(
  sourceIdName: string,
  key: TKey,
  oldRow: TOldRow,
) {
  /* eslint-disable perfectionist/sort-objects -- The order of the columns is the order of the table. */
  return {
    id: buildIdentity(),
    sourceId: sourceIdColumn(sourceIdName, key),
    operation: text('operation', { enum: OPERATIONS }).notNull(),
    oldRow,

    /*
     * Set by `Transactions.write`.
     * A connection that has served a transaction reads `''` outside one: `nullif` makes it `null`.
     */
    changedBy: withDefault(text('changed_by'), sql`nullif(current_setting('app.user_id', true), '')`),
    ...traceIdColumn(),
    ...createdAtColumn(),
  }
  /* eslint-enable perfectionist/sort-objects */
}

/*
 * Records the previous state of `source` rows into `history` on each update or delete.
 * - Update, after the change: only an update that happened is recorded, and `NEW` holds its generated columns.
 *   The components are rewritten after the root, so they are still in their previous state.
 * - Delete, before the change: the cascade to the components is an `after` trigger that runs before any other,
 *   so an `after` trigger would no longer find them. Returning `OLD` lets the delete go on.
 */
function historyTriggers(history: HistoryTable, capture: Capture) {
  const { source } = capture
  const name = `${getTableName(source)}_record_history`
  const recordHistory = pgFunction(name, {
    body: sql`BEGIN
  INSERT INTO ${history} (${sql.identifier(history.sourceId.name)}, ${sql.identifier(history.operation.name)}, ${sql.identifier(history.oldRow.name)})
  VALUES (OLD.${sql.identifier(source.id.name)}, TG_OP, ${oldRowJson(capture)});
  RETURN OLD;
END;`,
    // Fired by its triggers only: a role that could execute it could attach it to a table of its own and write into the history.
    execute: [],
    language: 'plpgsql',
    returns: 'trigger',
    // Runs as the owner of the tables: the runtime role cannot insert into the history.
    security: 'definer',
    set: { search_path: ['public', 'pg_temp'] },
  })

  return [
    pgTrigger('record_history_update', {
      events: ['update'],
      forEach: 'row',
      function: recordHistory,
      table: source,
      timing: 'after',
      when: 'OLD.* IS DISTINCT FROM NEW.*',
    }),
    pgTrigger('record_history_delete', {
      events: ['delete'],
      forEach: 'row',
      function: recordHistory,
      table: source,
      timing: 'before',
    }),
  ] as const
}

// The root row, with each component's rows under its table name.
function oldRowJson({ components, excluded, source }: Capture) {
  const root = rowToJson(sql`OLD`, source, excluded)

  if (components.length === 0) {
    return root
  }

  const rows = components.map(({ orderBy, rootColumn, table }) => {
    const order = orderBy.length === 0
      ? sql``
      : sql` ORDER BY ${sql.join(
        orderBy.map((column) => {
          return sql`component.${sql.identifier(column.name)}`
        }),
        sql`, `,
      )}`

    const componentJson = rowToJson(sql`component`, table, excluded)

    return sql`${getTableName(table)}, COALESCE((SELECT jsonb_agg(${componentJson}${order}) FROM ${table} AS component WHERE component.${sql.identifier(rootColumn.name)} = OLD.${sql.identifier(source.id.name)}), '[]'::jsonb)`
  })

  const componentsJson = sql.join(rows, sql`, `)

  return sql`${root} || jsonb_build_object(${componentsJson})`
}

// `row` as JSON, without the `excluded` columns of `table`.
function rowToJson(row: SQL, table: Table, excluded: readonly AnyPgColumn[]) {
  const names = excluded.filter((column) => {
    return column.table === table
  }).map((column) => {
    return column.name
  })

  return names.length === 0
    ? sql`to_jsonb(${row})`
    : sql`(to_jsonb(${row}) - ARRAY[${sql.join(
      names.map((name) => {
        return sql`${name}`
      }),
      sql`, `,
    )}]::text[])`
}

function toComponent(source: AggregateRoot, table: PgTable): Component {
  return { orderBy: getTableConfig(table).primaryKeys[0]?.columns ?? [], rootColumn: rootColumnOf(source, table), table }
}

// The capture of each table built by `pgHistoryTable()`.
const historyCaptures = new WeakMap<Table, HistoryCapture>()

/*
 * `<source>_history`, written only by the trigger on `source`, insert only (`privileges.ts`).
 * `export const [recipeHistoryTable, recipeHistoryTriggers] = pgHistoryTable(recipeTable, { components: [recipeStepTable] })`
 */
function pgHistoryTable<
  TSource extends AggregateRoot,
  const TComponents extends readonly PgTable[] = [],
  const TExcluded extends readonly AnyPgColumn[] = []
>(source: TSource, options: HistoryTableOptions<TComponents, TExcluded> = {}) {
  const { comment, privileges } = options
  const components = options.components ?? []
  const excluded = options.excluded ?? []
  const sourceName: TSource['_']['name'] = getTableName(source)
  const captured = components.map((component) => {
    return toComponent(source, component)
  })

  validateCapture(source, components, excluded)

  const table = withTableKind(
    typedPgTable(
      `${sourceName}_history`,
      historyColumns(`${sourceName}_id`, source.id, oldRowColumn(source, components, excluded)),
      (self) => {
        return [
          primaryKeyConstraint([self.id]),
          checkConstraint(checkName(self.operation), eqAny(self.operation, OPERATIONS)),
          index(indexName(self.sourceId, self.createdAt)).on(self.sourceId, self.createdAt),
        ]
      },
    ),
    'history',
    { comment, privileges },
  )

  historyCaptures.set(table, {
    components: components.map((component) => {
      return getTableName(component)
    }),
    source: sourceName,
  })

  return [table, historyTriggers(table, { components: captured, excluded, source })] as const
}

// `undefined` for a table not built by `pgHistoryTable()`.
function readHistoryCapture(table: Table): HistoryCapture | undefined {
  return historyCaptures.get(table)
}

// Throws when an excluded column is outside the captured tables, or when a component is named like a column of the source.
function validateCapture(source: AggregateRoot, components: readonly PgTable[], excluded: readonly AnyPgColumn[]) {
  const sourceName = getTableName(source)
  const capturedTables = new Set<Table>([source, ...components])
  const stray = excluded.find((column) => {
    return !capturedTables.has(column.table)
  })

  if (stray !== undefined) {
    throw new Error(`${getTableName(stray.table)}.${stray.name} is neither in ${sourceName} nor in its components`)
  }

  // A component's rows would replace the root column of the same name in `old_row`.
  const sourceColumns = new Set(getTableConfig(source).columns.map((column) => {
    return column.name
  }))
  const clash = components.map((component) => {
    return getTableName(component)
  }).find((name) => {
    return sourceColumns.has(name)
  })

  if (clash !== undefined) {
    throw new Error(`${clash} is both a component and a column of ${sourceName}`)
  }
}

export {
  pgHistoryTable,
  readHistoryCapture,
}
export type {
  CapturedRow,
  HistoryCapture,
  HistoryTableOptions,
  OldRow,
}
