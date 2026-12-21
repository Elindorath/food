import { integer, text, unique } from 'drizzle-orm/pg-core'

import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

const dishTypeTable = pgReferenceTable(
  'dish_type',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of meals within a meal plan slot.
    rank: integer('rank').notNull(),
    imageUrl: text('image_url'),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.rank)).on(table.rank)]
    },
    key: (table) => {
      return [table.code]
    },
  },
)

export {
  dishTypeTable,
}
