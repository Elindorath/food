import { quoteIdentifier, quoteLiteral } from './sql-text.ts'

import type { PgExtension } from './pg-extension.ts'

// `CREATE EXTENSION [IF NOT EXISTS] … [SCHEMA …] [VERSION …] [CASCADE];`
function createExtensionSql({ name, cascade, ifNotExists, schema, version }: PgExtension) {
  return `${[
    `CREATE EXTENSION ${ifNotExists === true ? 'IF NOT EXISTS ' : ''}${quoteIdentifier(name)}`,
    ...(schema === undefined ? [] : [`SCHEMA ${quoteIdentifier(schema)}`]),
    ...(version === undefined ? [] : [`VERSION ${quoteLiteral(version)}`]),
    ...(cascade === true ? ['CASCADE'] : []),
  ].join(' ')};`
}

// Leaves the extensions `CASCADE` installed.
function dropExtensionSql({ name }: PgExtension) {
  return `DROP EXTENSION IF EXISTS ${quoteIdentifier(name)};`
}

// What `ALTER EXTENSION … UPDATE` cannot change: the schema of its objects.
function updatableSignature({ schema }: PgExtension) {
  return JSON.stringify({ schema: schema ?? null })
}

// To the declared version, or to the default one of the control file. Only a notice when it is already installed.
function updateExtensionSql({ name, version }: PgExtension) {
  const target = version === undefined ? '' : ` TO ${quoteLiteral(version)}`

  return `ALTER EXTENSION ${quoteIdentifier(name)} UPDATE${target};`
}

export { createExtensionSql, dropExtensionSql, updatableSignature, updateExtensionSql }
