import { relations } from 'drizzle-orm'

import { userAllergenTable } from '../user-allergen-table.ts'
import { userIdentityTable } from '../user-identity-table.ts'
import { userRecentSearchTable } from '../user-recent-search-table.ts'
import { userSettingsTable } from '../user-settings-table.ts'
import { userTable } from '../user-table.ts'

const userRelations = relations(userTable, ({ many, one }) => {
  return {
    allergens: many(userAllergenTable),
    identity: one(userIdentityTable),
    recentSearches: one(userRecentSearchTable),
    settings: one(userSettingsTable),
  }
})

export {
  userRelations,
}
