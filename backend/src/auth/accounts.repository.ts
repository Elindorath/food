import { Injectable } from '@nestjs/common'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { notExists } from 'drizzle-pg-dialect/exists/exists'
import { and } from 'drizzle-pg-dialect/logical/logical'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'

import { aisleTable } from '../database/schema/aisle-table.ts'
import { cookingSessionTable } from '../database/schema/cooking-session-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { passkeyTable } from '../database/schema/passkey-table.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { savedRecipeTable } from '../database/schema/saved-recipe-table.ts'
import { shoppingItemTable } from '../database/schema/shopping-item-table.ts'
import { stockConsumptionTable } from '../database/schema/stock-consumption-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { storageLocationTable } from '../database/schema/storage-location-table.ts'
import { userAllergenTable } from '../database/schema/user-allergen-table.ts'
import { userIdentityTable } from '../database/schema/user-identity-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { userRecentSearchTable } from '../database/schema/user-recent-search-table.ts'
import { userSessionTable } from '../database/schema/user-session-table.ts'
import { userSettingsTable } from '../database/schema/user-settings-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'

type NewAccount = { email: string; name: string; userId: string; }

// The tables whose rows go with the account. `accounts.repository.spec.ts` fails when one with a `user_id` is missing.
const OWNED_TABLES = [
  userSessionTable,
  passkeyTable,
  cookingSessionTable,
  mealPlanEntryTable,
  stockConsumptionTable,
  shoppingItemTable,
  stockItemTable,
  userIngredientPreferenceTable,
  aisleTable,
  storageLocationTable,
  savedRecipeTable,
  userAllergenTable,
  userRecentSearchTable,
  userSettingsTable,
]

@Injectable()
class AccountsRepository {

  public constructor(private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  public async deleteIdentity(userId: string) {
    await this.transactions.current.delete(userIdentityTable).where(queryCondition(eq(userIdentityTable.userId, userId)))
  }

  /*
   * Deletes the data of the user. The recipes stay, with their photos: other users plan and save them.
   * The ratings stay in the averages, without the remarks, which only their author could read.
   */
  public async deleteOwnedData(userId: string) {
    const { current } = this.transactions

    for (const table of OWNED_TABLES) {
      // eslint-disable-next-line no-await-in-loop -- One connection runs the statements of a transaction one by one.
      await current.delete(table).where(queryCondition(eq(table.userId, userId)))
    }

    await current.update(recipeRatingTable).set(updateSet(recipeRatingTable, { remark: null }))
      .where(queryCondition(eq(recipeRatingTable.userId, userId)))

    const recipesOfPhoto = current.select({ id: recipeTable.id }).from(recipeTable)
      .where(queryCondition(eq(recipeTable.photoId, photoTable.id)))

    await current.delete(photoTable).where(queryCondition(and(eq(photoTable.createdByUserId, userId), notExists(recipesOfPhoto))))
  }

  public async findByEmail(email: string) {
    const [row] = await this.transactions.current
      .select({ name: userIdentityTable.name, userId: userIdentityTable.userId })
      .from(userIdentityTable)
      .where(queryCondition(eq(userIdentityTable.email, email)))

    return row
  }

  // The address of the user, locked: the account is not deleted until the end of the transaction.
  public async findEmailForUpdate(userId: string) {
    const [row] = await this.transactions.current
      .select({ email: userIdentityTable.email })
      .from(userIdentityTable)
      .where(queryCondition(eq(userIdentityTable.userId, userId)))
      .for('update')

    return row?.email
  }

  public async findIdentity(userId: string) {
    const [row] = await this.transactions.current
      .select({ name: userIdentityTable.name, email: userIdentityTable.email })
      .from(userIdentityTable)
      .where(queryCondition(eq(userIdentityTable.userId, userId)))

    return row
  }

  // Whether the account was created: not when another one has its address. The user may exist already, as a guest.
  public async insertIfAbsent({ name, userId, email }: NewAccount) {
    await this.insertUserIfAbsent(userId)

    const rows = await this.transactions.current
      .insert(userIdentityTable)
      .values(insertValues(userIdentityTable, { name, userId, email }))
      .onConflictDoNothing(conflictDoNothing(userIdentityTable, { target: userIdentityTable.email }))
      .returning({ userId: userIdentityTable.userId })

    return rows.length > 0
  }

  // A user without identity is a guest.
  public async insertUserIfAbsent(userId: string) {
    await this.transactions.current.insert(userTable).values(insertValues(userTable, { id: userId }))
      .onConflictDoNothing(conflictDoNothing(userTable, { target: userTable.id }))
  }

}

export { AccountsRepository, OWNED_TABLES }
