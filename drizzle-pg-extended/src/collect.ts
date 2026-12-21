import { getTableName, is, SQL } from 'drizzle-orm'
import { getTableConfig, PgDialect, PgTable } from 'drizzle-orm/pg-core'

import { isPgExtension } from './pg-extension.ts'
import { createExtensionSql, dropExtensionSql, updatableSignature, updateExtensionSql } from './pg-extension-sql.ts'
import { isPgFunctionDefinition } from './pg-function.ts'
import {
  createFunctionSql,
  dropFunctionSql,
  grantExecuteSql,
  inputTypes,
  replaceableSignature,
  replaceFunctionSql,
  revokeExecuteSql,
  revokePublicExecuteSql,
} from './pg-function-sql.ts'
import { isPgTriggerDefinition } from './pg-trigger.ts'
import { createTriggerSql, dropTriggerSql, triggerTarget } from './pg-trigger-sql.ts'
import { readPrivileges } from './privileges.ts'
import { grantPrivilegesSql, revokePrivilegesSql } from './privileges-sql.ts'
import { isSameObject, sortByKey } from './sql-object.ts'
import { readWithoutOverlaps } from './without-overlaps.ts'
import { addWithoutOverlapsSql, dropWithoutOverlapsSql } from './without-overlaps-sql.ts'

import type { IndexedColumn } from 'drizzle-orm/pg-core'

import type { PgExtension } from './pg-extension.ts'
import type { PgFunctionDefinition } from './pg-function.ts'
import type { PgTriggerDefinition } from './pg-trigger.ts'
import type { SqlObject } from './sql-object.ts'

// Operator classes an index can name, and the extension that provides them.
const OPERATOR_CLASS_EXTENSIONS: { [operatorClass: string]: string; } = {
  gin_trgm_ops: 'pg_trgm',
  gist_trgm_ops: 'pg_trgm',
}

const dialect = new PgDialect()

/*
 * The objects declared or implied by the exports of the schema files, sorted by key. A trigger brings its function.
 * Throws when an object needs an extension no schema file declares.
 */
export function collectSqlObjects(modules: Array<{ [key: string]: unknown; }>): SqlObject[] {
  const values = [
    ...new Set(modules.flatMap((module) => {
      return Object.values(module).flatMap((value) => {
        return [value, ...nestedValues(value)]
      })
    })),
  ]
  const tables = values.filter((value): value is PgTable => {
    return is(value, PgTable)
  })
  const extensions = values.filter(isPgExtension)
  const triggers = values.filter(isPgTriggerDefinition)
  const functions = new Set<PgFunctionDefinition>(Iterator.concat(
    values.filter(isPgFunctionDefinition),
    triggers.flatMap(({ function: target }) => {
      return isPgFunctionDefinition(target) ? [target] : []
    }),
  ))

  const objects: SqlObject[] = [
    ...extensions.map((definition) => {
      return extensionObject(definition)
    }),
    ...tables.flatMap((table) => {
      return tableObjects(table)
    }),
    ...[...functions].flatMap((definition) => {
      return functionObjects(definition)
    }),
    ...triggers.map((definition) => {
      return triggerObject(definition)
    }),
  ]

  assertExtensionsDeclared(tables, extensions)

  return sortByKey(withoutDuplicates(objects))
}

// Throws when a table needs an extension that is not declared.
function assertExtensionsDeclared(tables: PgTable[], extensions: PgExtension[]) {
  const declared = new Set(extensions.map(({ name }) => {
    return name
  }))
  const missing = requiredExtensions(tables).filter(({ extension }) => {
    return !declared.has(extension)
  })

  if (missing.length > 0) {
    throw new Error(
      `Declare the extensions the schema needs with pgExtension(): ${missing
        .map(({ tableName, extension }) => {
          return `${extension} (${tableName})`
        })
        .join(', ')}`,
    )
  }
}

// Written in the SQL of an expression, or set with `.op()` on a column.
function columnOperatorClasses(column: Partial<IndexedColumn | SQL>): string[] {
  if (is(column, SQL)) {
    return dialect.sqlToQuery(column).sql.matchAll(/\b\w+_ops\b/gu).map(([match]) => {
      return match
    }).toArray()
  }

  const operatorClass = 'indexConfig' in column ? column.indexConfig.opClass : undefined

  return operatorClass === undefined ? [] : [operatorClass]
}

function dotted(name: string, schema: string | undefined) {
  return schema === undefined ? name : `${schema}.${name}`
}

function extensionObject(definition: PgExtension): SqlObject {
  return {
    create: [createExtensionSql(definition)],
    drop: [dropExtensionSql(definition)],
    extension: true,
    key: `extension:${definition.name}`,
    replace: { signature: updatableSignature(definition), statements: [updateExtensionSql(definition)] },
  }
}

// Postgres identifies a function by its name and input types.
function functionIdentity(definition: PgFunctionDefinition) {
  return `${dotted(definition.name, definition.schema)}(${inputTypes(definition).join(', ')})`
}

function functionKey(definition: PgFunctionDefinition) {
  return `function:${functionIdentity(definition)}`
}

/*
 * `PUBLIC` loses `EXECUTE` with the function, and each role it names gets it as an object of its own, so that a role the
 * function no longer names loses it. `CREATE OR REPLACE` keeps the privileges.
 */
function functionObjects(definition: PgFunctionDefinition): SqlObject[] {
  const key = functionKey(definition)
  const revokePublic = definition.execute === undefined ? [] : [revokePublicExecuteSql(definition)]

  return [
    {
      create: [createFunctionSql(definition), ...revokePublic],
      drop: [dropFunctionSql(definition)],
      extension: false,
      key,
      replace: {
        signature: replaceableSignature(definition),
        statements: [replaceFunctionSql(definition), ...revokePublic],
      },
    },
    ...(definition.execute ?? []).map((role) => {
      return {
        create: [grantExecuteSql(definition, role)],
        dependsOn: [key],
        drop: [revokeExecuteSql(definition, role)],
        extension: false,
        key: `execute:${functionIdentity(definition)}:${role}`,
      }
    }),
  ]
}

function isDefinition(value: unknown) {
  return isPgExtension(value) || isPgFunctionDefinition(value) || isPgTriggerDefinition(value)
}

// The items of an exported array or plain object, such as the triggers of `export const [table, triggers] = …`.
function nestedValues(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value as unknown[]
  }

  const isPlainObject = typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype

  return (isPlainObject && !isDefinition(value)) ? Object.values(value) : []
}

function operatorClasses(table: PgTable) {
  return getTableConfig(table).indexes.flatMap((index) => {
    return index.config.columns.flatMap((column) => {
      return columnOperatorClasses(column)
    })
  })
}

// The extensions each table needs, by name.
function requiredExtensions(tables: PgTable[]) {
  return tables.flatMap((table) => {
    const tableName = getTableName(table)
    const fromIndexes = operatorClasses(table).flatMap((operatorClass) => {
      return OPERATOR_CLASS_EXTENSIONS[operatorClass] ?? []
    })
    // GiST compares the scalar columns of the constraint with `=`.
    const fromWithoutOverlaps = readWithoutOverlaps(table).length === 0 ? [] : ['btree_gist']

    return [...fromIndexes, ...fromWithoutOverlaps].map((extension) => {
      return { tableName, extension }
    })
  })
}

function tableObjects(table: PgTable): SqlObject[] {
  const { name, schema } = getTableConfig(table)
  const tableKey = dotted(name, schema)

  return [
    ...readWithoutOverlaps(table).map((definition) => {
      return {
        create: [addWithoutOverlapsSql(table, definition)],
        drop: [dropWithoutOverlapsSql(table, definition)],
        extension: false,
        key: `without_overlaps:${tableKey}:${definition.name}`,
      }
    }),
    // One object per role, so that a role the table no longer names loses its privileges. Granted again in place.
    ...Object.entries(readPrivileges(table) ?? {}).map(([role, privileges]) => {
      return {
        create: grantPrivilegesSql(table, role, privileges),
        drop: [revokePrivilegesSql(table, role)],
        extension: false,
        key: `privileges:${tableKey}:${role}`,
        replace: { signature: tableKey, statements: grantPrivilegesSql(table, role, privileges) },
      }
    }),
  ]
}

// A trigger depends on its `pgFunction`. A function given by reference is created outside the schema files.
function triggerObject(definition: PgTriggerDefinition): SqlObject {
  const { name, schema } = triggerTarget(definition)

  return {
    create: [createTriggerSql(definition)],
    drop: [dropTriggerSql(definition)],
    extension: false,
    key: `trigger:${dotted(name, schema)}:${definition.name}`,
    ...(isPgFunctionDefinition(definition.function) && { dependsOn: [functionKey(definition.function)] }),
  }
}

// An object declared twice, by two modules, is kept once. Two different objects cannot share a key.
function withoutDuplicates(objects: SqlObject[]) {
  const byKey = new Map<string, SqlObject>()

  for (const object of objects) {
    const known = byKey.get(object.key)

    if (known !== undefined && !isSameObject(known, object)) {
      throw new Error(`Two different objects are named ${object.key}`)
    }

    byKey.set(object.key, object)
  }

  return byKey.values().toArray()
}
