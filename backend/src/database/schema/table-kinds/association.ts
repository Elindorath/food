import { pgEntityTable } from './entity.ts'
import { withTableKind } from './table-kind.ts'
import { toIndexedForeignKey } from './table-options.ts'

import type { Except } from 'type-fest'

import type { EntityColumns, EntityTableOptions } from './entity.ts'
import type { Columns, ConfigColumns, Reference } from './table-options.ts'

export type AssociationTableOptions<TName extends string, TColumns extends Columns, TVersioned extends boolean> = Except<
  EntityTableOptions<TName, TColumns, TVersioned>,
  'businessKey'
> & {
  // The two sides of the relation, unique together.
  sides: (table: ConfigColumns<TName, TColumns>) => [Reference<TName, TColumns>, Reference<TName, TColumns>];
}

/*
 * An entity whose business key is the relation. The unique constraint serves lookups by the first side;
 * the second gets its own index.
 * `export const [membershipTable, membershipTriggers] = pgAssociationTable('membership', { … }, { … })`
 */
export function pgAssociationTable<TName extends string, TColumns extends Columns, TVersioned extends boolean>(
  name: TName,
  columns: TColumns,
  { comment, foreignKeys, privileges, sides, ...options }: AssociationTableOptions<TName, EntityColumns<TColumns, TVersioned>, TVersioned>,
) {
  const [table, triggers] = pgEntityTable(name, columns, {
    ...options,
    businessKey: (self) => {
      const [first, second] = sides(self)

      return [first.column, second.column]
    },
    foreignKeys: (self) => {
      const [first, second] = sides(self)

      return [toIndexedForeignKey(first, false), toIndexedForeignKey(second, true), ...(foreignKeys?.(self) ?? [])]
    },
  })

  return [withTableKind(table, 'association', { comment, privileges }), triggers] as const
}
