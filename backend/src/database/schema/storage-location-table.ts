import { integer, text, uuid } from 'drizzle-orm/pg-core'

import { pgEntityTable } from './table-kinds/entity.ts'
import { userTable } from './user-table.ts'

const [storageLocationTable, storageLocationTriggers] = pgEntityTable(
  'storage_location',
  {
    userId: uuid('user_id').notNull(),
    label: text('label').notNull(),
    position: integer('position').notNull(),
  },
  {
    businessKey: null,
    versioned: false,
    foreignKeys: (table) => {
      return [{ columns: [table.userId], onDelete: 'cascade', references: [userTable.id] }]
    },
  },
)

export {
  storageLocationTable,
  storageLocationTriggers,
}
