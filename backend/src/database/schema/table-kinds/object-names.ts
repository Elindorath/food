import { Buffer } from 'node:buffer'

import { getTableName } from 'drizzle-orm'
import { primaryKey } from 'drizzle-orm/pg-core'

import type { Table } from 'drizzle-orm'
import type { AnyPgColumn, ExtraConfigColumn } from 'drizzle-orm/pg-core'

// Postgres truncates longer identifiers without an error.
const MAX_IDENTIFIER_BYTES = 63

// Primary key, foreign key, unique, check, index, exclusion.
type NamePrefix = 'ck' | 'ex' | 'fk' | 'ix' | 'pk' | 'uq'

type NonEmptyColumns = [AnyPgColumn, ...AnyPgColumn[]]

function checkName(...columns: NonEmptyColumns) {
  return columnsName('ck', columns)
}

function columnsName(prefix: NamePrefix, columns: NonEmptyColumns) {
  return objectName(prefix, columns[0].table, ...columns.map((column) => {
    return column.name
  }))
}

function foreignKeyName(...columns: NonEmptyColumns) {
  return columnsName('fk', columns)
}

function indexName(...columns: NonEmptyColumns) {
  return columnsName('ix', columns)
}

// `<prefix>_<table>_<parts>`: the name shows in the errors the app translates.
function objectName(prefix: NamePrefix, table: Table, ...parts: string[]) {
  const name = [prefix, getTableName(table), ...parts].join('_')

  if (Buffer.byteLength(name, 'utf8') > MAX_IDENTIFIER_BYTES) {
    throw new Error(`${name} is longer than ${MAX_IDENTIFIER_BYTES} bytes`)
  }

  return name
}

// `pk_<table>`.
function primaryKeyConstraint(columns: [ExtraConfigColumn, ...ExtraConfigColumn[]]) {
  return primaryKey({ name: objectName('pk', columns[0].table), columns })
}

function uniqueName(...columns: NonEmptyColumns) {
  return columnsName('uq', columns)
}

export {
  checkName,
  foreignKeyName,
  indexName,
  MAX_IDENTIFIER_BYTES,
  objectName,
  primaryKeyConstraint,
  uniqueName,
}
export type {
  NamePrefix,
}
