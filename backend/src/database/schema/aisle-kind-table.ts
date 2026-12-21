import { integer, text, unique } from 'drizzle-orm/pg-core'

import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

export const aisleKindTable = pgReferenceTable(
  'aisle_kind',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of the aisles in the shopping list.
    rank: integer('rank').notNull(),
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
