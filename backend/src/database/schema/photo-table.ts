import { uuid } from 'drizzle-orm/pg-core'

import { bytea } from './column-helpers/bytea.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { userTable } from './user-table.ts'

// JPEG photos of the recipes and dish types, each in two sizes. A photo never changes: another one replaces it.
const [photoTable, photoTriggers] = pgEntityTable(
  'photo',
  {
    // Null for a photo of the reference data.
    createdByUserId: uuid('created_by_user_id'),
    large: bytea('large').notNull(),
    small: bytea('small').notNull(),
  },
  {
    businessKey: null,
    versioned: false,
    foreignKeys: (table) => {
      return [{ columns: [table.createdByUserId], onDelete: 'cascade', references: [userTable.id] }]
    },
  },
)

export {
  photoTable,
  photoTriggers,
}
