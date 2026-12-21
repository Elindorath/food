import { getTableColumns, is, sql } from 'drizzle-orm'
import { getTableConfig, getViewConfig, PgTable, PgView } from 'drizzle-orm/pg-core'

import { qualifiedName, quoteIdentifier, quoteLiteral, renderSqlText } from './sql-text.ts'

import type { SQL } from 'drizzle-orm'

import type { NamedReference } from './definition-checks.ts'
import type { PgTriggerDefinition } from './pg-trigger.ts'

// `CREATE [OR REPLACE] [CONSTRAINT] TRIGGER …;`
function createTriggerSql(definition: PgTriggerDefinition) {
  const { name, constraint, orReplace, timing } = definition
  const kind = `${orReplace === true ? 'OR REPLACE ' : ''}${constraint === undefined ? '' : 'CONSTRAINT '}TRIGGER`

  return `${[
    `CREATE ${kind} ${quoteIdentifier(name)}`,
    `${timing.toUpperCase()} ${renderEvents(definition)} ON ${triggerRelation(definition)}`,
    ...renderConstraint(definition),
    ...renderReferencing(definition),
    `FOR EACH ${level(definition)}`,
    ...renderCondition(definition),
    renderExecute(definition),
  ].join('\n')};`
}

function dropTriggerSql(definition: PgTriggerDefinition) {
  return `DROP TRIGGER IF EXISTS ${quoteIdentifier(definition.name)} ON ${triggerRelation(definition)};`
}

// Postgres makes a trigger statement-level by default; `pgTrigger` requires `forEach` except where only `row` fits.
function level({ forEach = 'row' }: PgTriggerDefinition) {
  return forEach.toUpperCase()
}

function relationName(relation: NamedReference | PgTable | PgView) {
  const { name, schema } = relationReference(relation)

  return qualifiedName(name, schema)
}

function relationReference(relation: NamedReference | PgTable | PgView): NamedReference {
  if (is(relation, PgTable)) {
    return getTableConfig(relation)
  }

  if (is(relation, PgView)) {
    return getViewConfig(relation)
  }

  return relation
}

function renderCondition({ table, when }: PgTriggerDefinition) {
  if (when === undefined) {
    return []
  }

  if (typeof when !== 'function') {
    return [`WHEN (${renderSqlText(when)})`]
  }

  // `pgTrigger` only accepts the callback form with a Drizzle table.
  if (!is(table, PgTable)) {
    throw new TypeError('A when callback needs a Drizzle table')
  }

  return [`WHEN (${renderSqlText(when({ NEW: rowReferences(table, 'NEW'), OLD: rowReferences(table, 'OLD') }))})`]
}

function renderConstraint({ constraint }: PgTriggerDefinition) {
  if (constraint === undefined || constraint === true) {
    return []
  }

  return [
    constraint.from === undefined ? undefined : `FROM ${relationName(constraint.from)}`,
    constraint.deferrable === undefined ? undefined : `DEFERRABLE ${constraint.deferrable.toUpperCase()}`,
  ].filter((clause) => {
    return clause !== undefined
  })
}

function renderEvents({ columns, events }: PgTriggerDefinition) {
  const names = (columns ?? []).map((column) => {
    return quoteIdentifier(typeof column === 'string' ? column : column.name)
  })

  return events
    .map((event) => {
      return (event === 'update' && names.length > 0) ? `UPDATE OF ${names.join(', ')}` : event.toUpperCase()
    })
    .join(' OR ')
}

// The arguments reach the function as text in `TG_ARGV`. A column is passed as its database name.
function renderExecute({ arguments: triggerArguments = [], function: target }: PgTriggerDefinition) {
  const literals = triggerArguments.map((argument) => {
    return quoteLiteral(typeof argument === 'object' ? argument.name : String(argument))
  })

  return `EXECUTE FUNCTION ${qualifiedName(target.name, target.schema)}(${literals.join(', ')})`
}

function renderReferencing({ referencing }: PgTriggerDefinition) {
  if (referencing === undefined) {
    return []
  }

  const tables = [
    referencing.old === undefined ? undefined : `OLD TABLE AS ${quoteIdentifier(referencing.old)}`,
    referencing.new === undefined ? undefined : `NEW TABLE AS ${quoteIdentifier(referencing.new)}`,
  ].filter((table) => {
    return table !== undefined
  })

  return [`REFERENCING ${tables.join(' ')}`]
}

// `NEW."title"`-style references to each column, keyed like the table's columns.
function rowReferences(table: PgTable, row: 'NEW' | 'OLD') {
  return Object.fromEntries<SQL>(
    Object.entries(getTableColumns(table)).map(([key, column]) => {
      return [key, sql.raw(`${row}.${quoteIdentifier(column.name)}`)]
    }),
  )
}

function triggerRelation(definition: PgTriggerDefinition) {
  const { name, schema } = triggerTarget(definition)

  return qualifiedName(name, schema)
}

// The table, view or foreign table the trigger is on: `pgTrigger` requires exactly one of them.
function triggerTarget({ foreignTable, table, view }: PgTriggerDefinition) {
  return relationReference(table ?? view ?? foreignTable)
}

export { createTriggerSql, dropTriggerSql, triggerTarget }
