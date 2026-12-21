import { qualifiedTableName, quoteIdentifier } from './sql-text.ts'

import type { PgTable } from 'drizzle-orm/pg-core'

import type { WithoutOverlaps } from './without-overlaps.ts'

function addWithoutOverlapsSql(table: PgTable, definition: WithoutOverlaps) {
  const kind = definition.constraint.toUpperCase()
  const columns = [...definition.columns.map((column) => {
    return quoteIdentifier(column)
  }), `${quoteIdentifier(definition.period)} WITHOUT OVERLAPS`]

  return `ALTER TABLE ${qualifiedTableName(table)} ADD CONSTRAINT ${quoteIdentifier(definition.name)} ${kind} (${columns.join(', ')});`
}

function dropWithoutOverlapsSql(table: PgTable, definition: WithoutOverlaps) {
  return `ALTER TABLE ${qualifiedTableName(table)} DROP CONSTRAINT IF EXISTS ${quoteIdentifier(definition.name)};`
}

export { addWithoutOverlapsSql, dropWithoutOverlapsSql }
