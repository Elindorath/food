import { integer, text, uuid } from 'drizzle-orm/pg-core'

import { aisleKindTable } from './aisle-kind-table.ts'
import { storageLocationTable } from './storage-location-table.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { userTable } from './user-table.ts'

const [aisleTable, aisleTriggers] = pgEntityTable(
  'aisle',
  {
    userId: uuid('user_id').notNull(),
    // Links the user's aisle to the catalogue's default aisle of an ingredient.
    kindCode: text('kind_code'),
    label: text('label').notNull(),
    position: integer('position').notNull(),
    defaultLocationId: uuid('default_location_id'),
  },
  {
    businessKey: null,
    versioned: false,
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.kindCode], onDelete: 'set null', references: [aisleKindTable.code] },
        { columns: [table.defaultLocationId], onDelete: 'set null', references: [storageLocationTable.id] },
      ]
    },
  },
)

export {
  aisleTable,
  aisleTriggers,
}
