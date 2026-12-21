import { is } from 'drizzle-orm'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import { isPgFunctionDefinition, isPgTriggerDefinition, readPrivileges, readWithoutOverlaps } from 'drizzle-pg-extended'
import { it as baseIt } from 'vitest'

import { readHistoryCapture } from '../database/schema/table-kinds/history.ts'
import type { HistoryCapture } from '../database/schema/table-kinds/history.ts'
import { readTableKind } from '../database/schema/table-kinds/table-kind.ts'
import type { TableKind } from '../database/schema/table-kinds/table-kind.ts'

import { importSchemaModules } from './import-schema-modules.ts'

import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { PgTriggerDefinition, TablePrivileges, WithoutOverlaps } from 'drizzle-pg-extended'

type SchemaTable = {
  capture: HistoryCapture | undefined;
  config: ReturnType<typeof getTableConfig>;
  kind: TableKind | undefined;
  name: string;
  privileges: TablePrivileges | undefined;
  triggers: PgTriggerDefinition[];
  withoutOverlaps: readonly WithoutOverlaps[];
}

function column(table: SchemaTable, name: string): AnyPgColumn | undefined {
  return table.config.columns.find((candidate) => {
    return candidate.name === name
  })
}

async function loadSchema() {
  const modules = await importSchemaModules()

  const pgTables = new Set(modules.flatMap((module) => {
    return Object.values(module).filter((value) => {
      return is(value, PgTable)
    })
  }))
  // Exported, or in an exported array: `export const [recipeTable, recipeTriggers] = …`.
  const values = modules.flatMap((module) => {
    return Object.values(module).flatMap((value) => {
      return Array.isArray(value) ? (value as unknown[]) : [value]
    })
  })
  const triggers = values.filter(isPgTriggerDefinition)

  return {
    functions: [
      ...new Set(Iterator.concat(values.filter(isPgFunctionDefinition), triggers.flatMap(({ function: target }) => {
        return isPgFunctionDefinition(target) ? [target] : []
      }))),
    ],
    tables: [...pgTables].map((table) => {
      const config = getTableConfig(table)

      return {
        name: config.name,
        capture: readHistoryCapture(table),
        config,
        kind: readTableKind(table),
        privileges: readPrivileges(table),
        triggers: triggers.filter((trigger) => {
          return trigger.table === table
        }),
        withoutOverlaps: readWithoutOverlaps(table),
      }
    }),
  }
}

function primaryKeyColumns(table: SchemaTable) {
  const composite = table.config.primaryKeys[0]?.columns ?? []
  const inline = table.config.columns.filter((candidate) => {
    return candidate.primary
  })

  return [...composite, ...inline].map((candidate) => {
    return candidate.name
  })
}

function violations(tables: SchemaTable[], isCompliant: (table: SchemaTable) => boolean, kinds?: TableKind[]) {
  return tables
    .filter((table) => {
      return kinds === undefined || (table.kind !== undefined && kinds.includes(table.kind))
    })
    .filter((table) => {
      return !isCompliant(table)
    })
    .map((table) => {
      return table.name
    })
}

/*
 * `it` with the tables and functions of the Drizzle schema, read as drizzle-kit and drizzle-pg-extended do: no database
 * is needed. `db:drizzle-pg-extended:check` checks the migrations.
 */
const it = baseIt
  .extend('schema', { scope: 'file' }, loadSchema)
  .extend('tables', { scope: 'file' }, ({ schema }) => {
    return schema.tables
  })
  .extend('functions', { scope: 'file' }, ({ schema }) => {
    return schema.functions
  })

export { column, it, primaryKeyColumns, violations }
export type { SchemaTable }
