// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- Brings the types of `pg/lib/utils.js` to the projects that compile these sources.
/// <reference path="./pg-utilities.d.ts" />
import { Column, is, isSQLWrapper, Name, Param as Parameter, Placeholder, SQL, sql, StringChunk, Table, View } from 'drizzle-orm'
import pgUtilities from 'pg/lib/utils.js'

import { encodeParameter } from '../postgres-client.ts'

import type { SQLChunk, SQLWrapper } from 'drizzle-orm'

function inlineChunk(chunk: unknown): SQLChunk {
  if (is(chunk, Placeholder)) {
    throw new TypeError(`The placeholder ${chunk.name} has no value to write`)
  }

  if (is(chunk, Parameter)) {
    return inlineParameter(chunk)
  }

  // Drizzle writes an array as a list between parentheses.
  if (Array.isArray(chunk)) {
    return chunk.map((element) => {
      return inlineChunk(element)
    })
  }

  if (!isSQLWrapper(chunk)) {
    return chunk === undefined ? chunk : sqlLiteral(chunk)
  }

  return inlineWrapper(chunk)
}

/** The value of `parameter`, encoded as it would be sent. */
function inlineParameter(parameter: Parameter): SQLChunk {
  const value: unknown = parameter.value === null ? null : parameter.encoder.mapToDriverValue(parameter.value)

  return is(value, SQL) ? inlineValues(value) : sqlLiteral(value)
}

/**
 * `expression` with its values written as SQL literals instead of parameters, for SQL drizzle-kit writes into
 * migrations without its parameters. A value is encoded as it would be sent as a parameter, column encoder included.
 */
function inlineValues<T>(expression: SQL<T>): SQL<T> {
  return new SQL<T>(expression.queryChunks.map((element) => {
    return inlineChunk(element)
  }))
}

/** `wrapper` with its values inlined, between parentheses unless Drizzle writes it without. */
function inlineWrapper(wrapper: SQLWrapper): SQLChunk {
  if (is(wrapper, SQL)) {
    return inlineValues(wrapper)
  }

  if (isWrittenAsIs(wrapper)) {
    return wrapper
  }

  const inner = inlineValues(wrapper.getSQL())

  return wrapper.shouldOmitSQLParens?.() === true ? inner : sql`(${inner})`
}

/** SQL wrappers Drizzle writes as they are, without parentheses. */
const WRITTEN_AS_IS = [StringChunk, Name, Column, Table, View] as const

function isWrittenAsIs(chunk: SQLWrapper): boolean {
  return WRITTEN_AS_IS.some((entity) => {
    return is(chunk, entity)
  })
}

/**
 * `value` as an SQL literal: the text node-postgres would send as a parameter, quoted, so PostgreSQL types it from its
 * context, as a parameter. Finite numbers, bigints and booleans are written as they are.
 */
function sqlLiteral(value: unknown): SQL {
  if (typeof value === 'boolean' || typeof value === 'bigint' || (typeof value === 'number' && Number.isFinite(value))) {
    return sql.raw(String(value))
  }

  const text = pgUtilities.prepareValue(encodeParameter(value))

  if (text === null) {
    return sql.raw('null')
  }

  if (typeof text !== 'string') {
    throw new TypeError('Bytes have no SQL literal here')
  }

  return sql.raw(`'${text.replaceAll("'", "''")}'`)
}

export { inlineValues, sqlLiteral }
