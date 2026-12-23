import { text, unique } from 'drizzle-orm/pg-core'

import { buildIdentity } from './column-helpers/build-identity.ts'
import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

const allergenTable = pgReferenceTable(
  'allergen',
  {
    id: buildIdentity(),
    // Stable name of the allergen in the API, such as GLUTEN.
    code: text('code').notNull(),
    label: text('label').notNull(),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.code)).on(table.code), unique(uniqueName(table.label)).on(table.label)]
    },
    key: (table) => {
      return [table.id]
    },
  },
)

export {
  allergenTable,
}
