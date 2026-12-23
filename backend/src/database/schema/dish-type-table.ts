import { integer, text, unique, uuid } from 'drizzle-orm/pg-core'

import { photoTable } from './photo-table.ts'
import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

const dishTypeTable = pgReferenceTable(
  'dish_type',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of meals within a meal plan slot.
    rank: integer('rank').notNull(),
    photoId: uuid('photo_id'),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.rank)).on(table.rank)]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.photoId], onDelete: 'set null', references: [photoTable.id] }]
    },
    key: (table) => {
      return [table.code]
    },
  },
)

export {
  dishTypeTable,
}
