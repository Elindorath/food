import { getTableName } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'

import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core'

export type AggregateRoot = PgTable & { id: AnyPgColumn; }

// The column of `component` whose single-column foreign key references the root's `id`.
export function rootColumnOf(root: AggregateRoot, component: PgTable) {
  const config = getTableConfig(component)
  const rootColumn = config.foreignKeys
    .map((foreignKey) => {
      return foreignKey.reference()
    })
    .find(({ columns, foreignColumns }) => {
      return columns.length === 1 && foreignColumns[0] === root.id
    })?.columns[0]

  if (rootColumn === undefined) {
    throw new Error(`${config.name} has no foreign key to ${getTableName(root)}.${root.id.name}`)
  }

  return rootColumn
}
