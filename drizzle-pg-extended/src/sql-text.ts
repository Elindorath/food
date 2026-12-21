import { sql } from 'drizzle-orm'
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core'

import type { PgTable } from 'drizzle-orm/pg-core'

import type { SqlText } from './definition-checks.ts'

const dialect = new PgDialect()

// Quoted with a tag the body does not contain, so the body needs no escaping: `$body$`, else `$body_1$`, …
function dollarQuote(body: string) {
  let tag = '$body$'
  let attempt = 0

  while (body.includes(tag)) {
    attempt += 1
    tag = `$body_${attempt}$`
  }

  return `${tag}\n${body}\n${tag}`
}

// Without a schema, the name resolves through the `search_path`.
function qualifiedName(name: string, schema?: string) {
  return schema === undefined ? quoteIdentifier(name) : `${quoteIdentifier(schema)}.${quoteIdentifier(name)}`
}

// Reads the schema of the table, which is only known once its columns are built.
function qualifiedTableName(table: PgTable) {
  const { name, schema } = getTableConfig(table)

  return qualifiedName(name, schema)
}

// `user name` becomes `"user name"`, and inner quotes are doubled.
function quoteIdentifier(identifier: string) {
  return `"${identifier.replaceAll('"', '""')}"`
}

// `it's` becomes `'it''s'`.
function quoteLiteral(value: string) {
  return `'${value.replaceAll("'", "''")}'`
}

/*
 * DDL takes no bind parameters: the values of a `sql` template are inlined as literals.
 * The template is wrapped so that inlining does not change it.
 */
function renderSqlText(text: SqlText) {
  return typeof text === 'string' ? text : dialect.sqlToQuery(sql`${text}`.inlineParams()).sql
}

export { dollarQuote, qualifiedName, qualifiedTableName, quoteIdentifier, quoteLiteral, renderSqlText }
