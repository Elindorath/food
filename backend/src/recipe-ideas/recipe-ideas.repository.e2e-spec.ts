import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { cookingSessionTable } from '../database/schema/cooking-session-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { stockAdjustmentTable } from '../database/schema/stock-adjustment-table.ts'
import { stockConsumptionTable } from '../database/schema/stock-consumption-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userIngredientPreferenceTable } from '../database/schema/user-ingredient-preference-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipeIdeasRepository } from './recipe-ideas.repository.ts'

import type { RecipeIdeaCriteria } from './recipe-ideas.repository.ts'

const USER = '019b0f7e-0000-7000-8000-0000000a0101'
const OTHER_USER = '019b0f7e-0000-7000-8000-0000000a0102'
const PRINCIPAL = { sessionId: 'session', userId: USER }

// In the order of the ideas, none being cooked nor planned.
const CREAM_SOUP = '019b0f7e-0000-7000-8000-0000000b0105'
const CREAM_PIE = '019b0f7e-0000-7000-8000-0000000b0104'
const OMELETTE = '019b0f7e-0000-7000-8000-0000000b0103'
const EGG_SALAD = '019b0f7e-0000-7000-8000-0000000b0101'
const LEEK_SALAD = '019b0f7e-0000-7000-8000-0000000b0102'
const DELETED = '019b0f7e-0000-7000-8000-0000000b0106'
const WITHOUT_CREAM_SOUP = [CREAM_PIE, OMELETTE, EGG_SALAD, LEEK_SALAD]
const ALL = [CREAM_SOUP, ...WITHOUT_CREAM_SOUP]

const CREAM = '019b0f7e-0000-7000-8000-0000000c0101'
const EGG = '019b0f7e-0000-7000-8000-0000000c0102'
const LEEK = '019b0f7e-0000-7000-8000-0000000c0103'
const SALT = '019b0f7e-0000-7000-8000-0000000c0104'

const EGGS_IN_STOCK = '019b0f7e-0000-7000-8000-0000000d0102'
const CONSUMPTION = '019b0f7e-0000-7000-8000-0000000e0101'

// Cream expires soon and eggs do not; salt is a staple; leeks are missing.
const INGREDIENTS_OF = {
  [CREAM_PIE]: [CREAM, LEEK],
  [CREAM_SOUP]: [CREAM, SALT],
  [DELETED]: [CREAM],
  [EGG_SALAD]: [EGG, LEEK],
  [LEEK_SALAD]: [LEEK, SALT],
  [OMELETTE]: [EGG, SALT],
}

const COUNTED = Temporal.Instant.from('2026-12-01T10:00:00Z')
const COOKED_AFTER = Temporal.Instant.from('2026-12-09T10:00:00Z')
const RECENTLY = Temporal.Instant.from('2026-12-20T18:00:00Z')

const criteria: RecipeIdeaCriteria = {
  userId: USER,
  cookedAfter: COOKED_AFTER,
  expiringUntil: Temporal.PlainDate.from('2026-12-26'),
  plannedAfter: Temporal.PlainDate.from('2026-12-09'),
}

const findIds = async (repository: RecipeIdeasRepository, overrides: Partial<RecipeIdeaCriteria> = {}, limit = 10) => {
  const rows = await repository.find({ ...criteria, ...overrides }, limit)

  return rows.map(({ id }) => {
    return id
  })
}

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertCatalogue = async (database: DrizzleService['database']) => {
  const zero = new Decimal(0)

  await database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: 'g', code: 'idea-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) }]))
  await database.insert(storageLocationKindTable).values(insertValues(storageLocationKindTable, [{ code: 'idea-fridge', label: 'Fridge', rank: 740 }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'idea-grocery', label: 'Grocery', rank: 740 }]))
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'IDEA_MAIN', label: 'Idea main', rank: 740 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: CREAM, name: 'Idea cream', dietRank: 1 },
    { id: EGG, name: 'Idea egg', dietRank: 1 },
    { id: LEEK, name: 'Idea leek', dietRank: 0 },
    { id: SALT, name: 'Idea salt', dietRank: 0 },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'idea-grocery', defaultUnitCode: 'idea-g', fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
}

// The leek salad has the best rating; the other user has leeks in stock.
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await insertCatalogue(drizzleService.database)
  await transactions.write(PRINCIPAL, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER }, { id: OTHER_USER }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, Object.keys(INGREDIENTS_OF).map((id) => {
      return { createdByUserId: USER, id, deletedAt: id === DELETED ? COUNTED : null, difficulty: 2, dishTypeCode: 'IDEA_MAIN', title: `Recipe ${id}` }
    })))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, Object.entries(INGREDIENTS_OF).flatMap(([recipeId, ingredientIds]) => {
      return ingredientIds.map((ingredientId, index) => {
        return { ingredientId, recipeId, position: index + 1, quantity: new Decimal(100), unitCode: 'idea-g' }
      })
    })))
    await current.insert(recipeRatingTable).values(insertValues(recipeRatingTable, [
      { recipeId: EGG_SALAD, userId: USER, changedAt: COUNTED, value: 5 },
      { recipeId: LEEK_SALAD, userId: USER, changedAt: COUNTED, value: 4 },
    ]))
    await current.insert(userIngredientPreferenceTable).values(insertValues(userIngredientPreferenceTable, [
      { ingredientId: SALT, userId: USER, isStaple: true, stapleChangedAt: COUNTED },
    ]))
    await current.insert(stockItemTable).values(insertValues(stockItemTable, [
      { id: '019b0f7e-0000-7000-8000-0000000d0101', ingredientId: CREAM, userId: USER, bestBefore: Temporal.PlainDate.from('2026-12-26') },
      { id: EGGS_IN_STOCK, ingredientId: EGG, userId: USER, bestBefore: Temporal.PlainDate.from('2026-12-27') },
      { id: '019b0f7e-0000-7000-8000-0000000d0103', ingredientId: LEEK, userId: USER, bestBefore: Temporal.PlainDate.from('2026-12-24'), deletedAt: COUNTED },
      { id: '019b0f7e-0000-7000-8000-0000000d0104', ingredientId: LEEK, userId: OTHER_USER, bestBefore: Temporal.PlainDate.from('2026-12-24') },
    ].map((batch) => {
      return { deletedAt: null, ...batch, bestBeforeChangedAt: COUNTED, locationChangedAt: COUNTED, locationCode: 'idea-fridge', quantity: new Decimal(500), quantityChangedAt: COUNTED, unitCode: 'idea-g' }
    })))
  })

  return { repository: new RecipeIdeasRepository(drizzleService), transactions }
}

describe(RecipeIdeasRepository, () => {
  it('should rank the live recipes by ingredients to use soon, then missing ones, then rating', async ({ drizzleService }) => {
    expect.assertions(1)

    const { repository } = await insertRecipes(drizzleService)

    await expect(findIds(repository)).resolves.toStrictEqual(ALL)
  })

  it('should stop at the limit', async ({ drizzleService }) => {
    expect.assertions(1)

    const { repository } = await insertRecipes(drizzleService)

    await expect(findIds(repository, {}, 2)).resolves.toStrictEqual([CREAM_SOUP, CREAM_PIE])
  })

  it('should leave out the recipes the food preferences exclude', async ({ drizzleService }) => {
    expect.assertions(2)

    const { repository } = await insertRecipes(drizzleService)

    await expect(findIds(repository, { maxDietRank: 0 })).resolves.toStrictEqual([LEEK_SALAD])
    await expect(findIds(repository, { excludedIngredientIds: [LEEK] })).resolves.toStrictEqual([CREAM_SOUP, OMELETTE])
  })

  it.for([
    { name: 'leave out a recipe finished recently', found: WITHOUT_CREAM_SOUP, session: { userId: USER, finishedAt: RECENTLY } },
    { name: 'keep a recipe finished long ago', found: ALL, session: { userId: USER, finishedAt: COOKED_AFTER } },
    { name: 'keep a recipe being cooked', found: ALL, session: { userId: USER, finishedAt: null } },
    { name: 'keep a recipe another user finished', found: ALL, session: { userId: OTHER_USER, finishedAt: RECENTLY } },
  ])('should $name', async ({ found, session }, { drizzleService }) => {
    expect.assertions(1)

    const { repository, transactions } = await insertRecipes(drizzleService)

    await transactions.write(PRINCIPAL, async () => {
      await transactions.current.insert(cookingSessionTable).values(insertValues(cookingSessionTable, [{ ...session, recipeId: CREAM_SOUP, recipeVersion: 1, servings: 4 }]))
    })

    await expect(findIds(repository)).resolves.toStrictEqual(found)
  })

  it.for([
    { name: 'leave out a recipe planned recently', found: WITHOUT_CREAM_SOUP, meal: { date: '2026-12-10', deletedAt: null } },
    { name: 'leave out a recipe planned ahead', found: WITHOUT_CREAM_SOUP, meal: { date: '2027-01-15', deletedAt: null } },
    { name: 'keep a recipe planned long ago', found: ALL, meal: { date: '2026-12-09', deletedAt: null } },
    { name: 'keep a recipe removed from the planning', found: ALL, meal: { date: '2026-12-24', deletedAt: RECENTLY } },
  ])('should $name', async ({ found, meal }, { drizzleService }) => {
    expect.assertions(1)

    const { repository, transactions } = await insertRecipes(drizzleService)

    await transactions.write(PRINCIPAL, async () => {
      await transactions.current.insert(mealPlanEntryTable).values(insertValues(mealPlanEntryTable, [{
        recipeId: CREAM_SOUP,
        userId: USER,
        date: Temporal.PlainDate.from(meal.date),
        deletedAt: meal.deletedAt,
        placementChangedAt: COUNTED,
        servings: 4,
        servingsChangedAt: COUNTED,
        slot: 'DINNER' as const,
      }]))
    })

    await expect(findIds(repository)).resolves.toStrictEqual(found)
  })

  // The omelette used up the eggs: without them, the egg salad misses two ingredients.
  it.for([
    { name: 'leave out a recipe that took from the stock, an empty batch being missing', cancelledAt: null, found: [CREAM_SOUP, CREAM_PIE, LEEK_SALAD, EGG_SALAD] },
    { name: 'keep a recipe whose consumption was undone, and its batch', cancelledAt: RECENTLY, found: ALL },
  ])('should $name', async ({ cancelledAt, found }, { drizzleService }) => {
    expect.assertions(1)

    const { repository, transactions } = await insertRecipes(drizzleService)

    await transactions.write(PRINCIPAL, async () => {
      const { current } = transactions

      await current.insert(stockConsumptionTable).values(insertValues(stockConsumptionTable, [
        { id: CONSUMPTION, recipeId: OMELETTE, userId: USER, cancelledAt, occurredAt: RECENTLY },
      ]))
      await current.insert(stockAdjustmentTable).values(insertValues(stockAdjustmentTable, [
        { stockConsumptionId: CONSUMPTION, stockItemId: EGGS_IN_STOCK, quantity: new Decimal(-500), unitCode: 'idea-g' },
      ]))
    })

    await expect(findIds(repository)).resolves.toStrictEqual(found)
  })
})
