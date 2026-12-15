import { withComment } from '@onozaty/drizzle-db-comments-generator'
import { withPrivileges } from 'drizzle-pg-extended'

import { KIND_PRIVILEGES } from './privileges.ts'

import type { Table } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'

import type { TablePrivileges } from './privileges.ts'

const TABLE_KINDS = [
  'entity',
  'event',
  'link',
  'association',
  'component',
  'extension',
  'reference',
  'temporal',
  'history',
  'snapshot',
  'derived',
  'ephemeral',
] as const

type TableKind = typeof TABLE_KINDS[number]

// Where `withComment` stores the table comment.
const TABLE_COMMENT = Symbol.for('drizzle-db-comments-generator:TableComment')

type TableKindOptions = {
  // Description of the table, after its category in the table comment.
  comment?: string | undefined;
  // Those of the kind when omitted.
  privileges?: TablePrivileges | undefined;
}

// `undefined` for a table without a category.
function readTableKind(table: Table): TableKind | undefined {
  const comment: unknown = Reflect.get(table, TABLE_COMMENT)

  if (typeof comment !== 'string') {
    return undefined
  }

  const kind = (/^kind:(?<kind>\w+)/u).exec(comment)?.groups?.kind

  return TABLE_KINDS.find((known) => {
    return known === kind
  })
}

// The first line of the table comment holds the category, checked by `table-kinds.spec.ts`.
function withTableKind<TTable extends PgTable>(
  table: TTable,
  kind: TableKind,
  { comment, privileges = KIND_PRIVILEGES[kind] }: TableKindOptions = {},
) {
  return withPrivileges(withComment(table, comment === undefined ? `kind:${kind}` : `kind:${kind}\n${comment}`), privileges)
}

export {
  readTableKind,
  TABLE_KINDS,
  withTableKind,
}
export type {
  TableKind,
  TableKindOptions,
}
