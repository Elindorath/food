import { unique } from 'drizzle-orm/pg-core'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { createdAtColumn, updatedAtColumn, versionColumn } from './common-columns.ts'
import { keepCreatedAtTrigger } from './keep-created-at-trigger.ts'
import { primaryKeyConstraint, uniqueName } from './object-names.ts'
import { setUpdatedAtTrigger } from './set-updated-at-trigger.ts'
import { withTableKind } from './table-kind.ts'
import { tableOptionsConstraints, typedPgTable } from './table-options.ts'

import type { ExtraConfigColumn } from 'drizzle-orm/pg-core'

import type { Columns, ConfigColumns, NonEmpty, TableOptions } from './table-options.ts'

type EntityColumns<TColumns extends Columns, TVersioned extends boolean> = ReturnType<typeof entityColumns>
  & TColumns
  & (TVersioned extends true ? ReturnType<typeof versionColumn> : unknown)

type EntityTableOptions<TName extends string, TColumns extends Columns, TVersioned extends boolean> = TableOptions<
  TName,
  TColumns
> & {
  // `null` for an entity without a business key, or whose key needs a partial unique index (soft delete).
  businessKey: ((table: ConfigColumns<TName, TColumns>) => NonEmpty<ExtraConfigColumn>) | null;
  // Edited concurrently, or root of an aggregate.
  versioned: TVersioned;
}

function entityColumns() {
  return {
    id: buildIdentity(),
    ...createdAtColumn(),
    ...updatedAtColumn(),
  }
}

/*
 * Export both: drizzle-kit finds the table, drizzle-pg-extended the triggers.
 * `export const [recipeTable, recipeTriggers] = pgEntityTable('recipe', { … }, { … })`
 */
function pgEntityTable<TName extends string, TColumns extends Columns, TVersioned extends boolean>(
  name: TName,
  columns: TColumns,
  options: EntityTableOptions<TName, EntityColumns<TColumns, TVersioned>, TVersioned>,
) {
  const { businessKey, versioned } = options

  // TypeScript cannot type the conditional spread.
  const allColumns = {
    ...entityColumns(),
    ...(versioned && versionColumn()),
    ...columns,
  } as EntityColumns<TColumns, TVersioned>

  const table = withTableKind(
    typedPgTable(name, allColumns, (self) => {
      const key = businessKey?.(self)

      return [
        primaryKeyConstraint([self.id]),
        ...(key === undefined ? [] : [unique(uniqueName(...key)).on(...key)]),
        ...tableOptionsConstraints(self, options),
      ]
    }),
    'entity',
    { comment: options.comment, privileges: options.privileges },
  )

  return [table, [setUpdatedAtTrigger(table), keepCreatedAtTrigger(table)]] as const
}

export {
  entityColumns,
  pgEntityTable,
}
export type {
  EntityColumns,
  EntityTableOptions,
}
