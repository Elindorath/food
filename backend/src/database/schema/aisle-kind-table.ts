import { integer, text, unique } from 'drizzle-orm/pg-core'

import { storageLocationKindTable } from './storage-location-kind-table.ts'
import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

export const aisleKindTable = pgReferenceTable(
  'aisle_kind',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of the aisles in the shopping list.
    rank: integer('rank').notNull(),
    // Where its items are usually put away; null when they have no usual place.
    defaultStorageLocationCode: text('default_storage_location_code'),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.rank)).on(table.rank)]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.defaultStorageLocationCode], onDelete: 'no action', references: [storageLocationKindTable.code] }]
    },
    key: (table) => {
      return [table.code]
    },
  },
)
