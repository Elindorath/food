import { text, unique } from 'drizzle-orm/pg-core'

import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

// Places whose produce has the same seasons.
const climateZoneTable = pgReferenceTable(
  'climate_zone',
  {
    // Stable name of the zone in the API, such as FR.
    code: text('code').notNull(),
    label: text('label').notNull(),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.label)).on(table.label)]
    },
    key: (table) => {
      return [table.code]
    },
  },
)

export {
  climateZoneTable,
}
