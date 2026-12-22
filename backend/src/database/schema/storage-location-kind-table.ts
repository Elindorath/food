import { integer, text, unique } from 'drizzle-orm/pg-core'

import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

// Where stock items are kept, the same for every user.
export const storageLocationKindTable = pgReferenceTable(
  'storage_location_kind',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of the locations in the stock.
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
