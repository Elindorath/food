import { NotFoundException } from '@nestjs/common'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { it } from '../testing/database-test.ts'

import { ShoppingListRepository } from './shopping-list.repository.ts'
import { ShoppingListService } from './shopping-list.service.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0011'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0012'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }

const FLOUR = '019b0f7e-0000-7000-8000-0000000f0011'
const EGG = '019b0f7e-0000-7000-8000-0000000f0012'
const UNKNOWN = '019b0f7e-0000-7000-8000-0000000f0019'
const PANCAKES = '019b0f7e-0000-7000-8000-0000000a0011'

const MONDAY_MEAL = '019b0f7e-0001-7000-8000-0000000e0011'
const TUESDAY_MEAL = '019b0f7e-0002-7000-8000-0000000e0012'
const PAST_MEAL = '019b0f7e-0003-7000-8000-0000000e0013'
const MEAL_OF_B = '019b0f7e-0004-7000-8000-0000000e0014'

const MONDAY = Temporal.PlainDate.from('2026-12-21')
const WEEK = { from: MONDAY, to: MONDAY.add({ days: 6 }) }
const EARLIER = Temporal.Instant.from('2026-12-20T10:00:00Z')
const LATER = Temporal.Instant.from('2026-12-20T11:00:00Z')

const zero = new Decimal(0)

const flourNeed = (mealPlanEntryId: string, quantity: number) => {
  return { mealPlanEntryId, quantity: new Decimal(quantity), unitCode: 'shop-g' }
}

const flourOf = async (service: ShoppingListService) => {
  const { items } = await service.list(PRINCIPAL_A, WEEK)

  return items.filter(({ ingredientId }) => {
    return ingredientId === FLOUR
  }).map(({ quantity, status }) => {
    return { quantity, status }
  })
}

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertMeals = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService

  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'shop-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) },
    { abbreviation: 'pc', code: 'shop-piece', dimension: 'COUNT' as const, label: 'piece', toBase: null },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [
    { code: 'shop-dairy', label: 'Dairy', rank: 220 },
    { code: 'shop-grocery', label: 'Grocery', rank: 260 },
  ]))
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'SHOP_MAIN', label: 'Main course', rank: 420 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: FLOUR, name: 'Flour', defaultAisleCode: 'shop-grocery', defaultUnitCode: 'shop-g' },
    { id: EGG, name: 'Eggs', defaultAisleCode: 'shop-dairy', defaultUnitCode: 'shop-piece' },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
  await transactions.write(PRINCIPAL_A, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { createdByUserId: USER_A, id: PANCAKES, difficulty: 1, dishTypeCode: 'SHOP_MAIN', servings: 4, title: 'Pancakes' },
    ]))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, [
      { ingredientId: FLOUR, recipeId: PANCAKES, position: 1, quantity: new Decimal(250), unitCode: 'shop-g' },
      { ingredientId: EGG, recipeId: PANCAKES, position: 2, quantity: new Decimal(4), unitCode: 'shop-piece' },
    ]))
    await current.insert(mealPlanEntryTable).values(insertValues(mealPlanEntryTable, [
      { id: MONDAY_MEAL, userId: USER_A, date: MONDAY, servings: 4 },
      { id: TUESDAY_MEAL, userId: USER_A, date: MONDAY.add({ days: 1 }), servings: 2 },
      { id: PAST_MEAL, userId: USER_A, date: MONDAY.subtract({ days: 1 }), servings: 4 },
      { id: MEAL_OF_B, userId: USER_B, date: MONDAY, servings: 4 },
    ].map((meal) => {
      return { ...meal, recipeId: PANCAKES, placementChangedAt: EARLIER, servingsChangedAt: EARLIER, slot: 'DINNER' as const }
    })))
  })

  return new ShoppingListService(new ShoppingListRepository(transactions), transactions)
}

describe(ShoppingListService, () => {
  it('should list the needs of the meals of the period only, scaled to their servings', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await insertMeals(drizzleService)
    const { items } = await service.list(PRINCIPAL_A, WEEK)

    expect(items.map(({ name, needs, quantity, unitCode }) => {
      return { name, meals: needs.map(({ mealPlanEntryId }) => {
        return mealPlanEntryId
      }), quantity, unitCode }
    })).toStrictEqual([
      { name: 'Eggs', meals: [MONDAY_MEAL, TUESDAY_MEAL], quantity: 6, unitCode: 'shop-piece' },
      { name: 'Flour', meals: [MONDAY_MEAL, TUESDAY_MEAL], quantity: 375, unitCode: 'shop-g' },
    ])
  })

  it('should keep a checked need in the cart, ignore an older change, and bring it back to buy on an undo', async ({ drizzleService }) => {
    expect.assertions(3)

    const service = await insertMeals(drizzleService)
    const needs = [flourNeed(MONDAY_MEAL, 250), flourNeed(TUESDAY_MEAL, 125)]

    await service.setChecked(PRINCIPAL_A, FLOUR, { addedNeed: false, changedAt: LATER, isSet: true, needs })

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 375, status: 'CHECKED' }])

    await service.setChecked(PRINCIPAL_A, FLOUR, { addedNeed: false, changedAt: EARLIER, isSet: false, needs })

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 375, status: 'CHECKED' }])

    await service.setChecked(PRINCIPAL_A, FLOUR, { addedNeed: false, changedAt: LATER.add({ minutes: 1 }), isSet: false, needs })

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 375, status: 'TO_BUY' }])
  })

  it('should not undo a removal with an uncheck, and leave out the meals of other users', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await insertMeals(drizzleService)
    const needs = [flourNeed(MONDAY_MEAL, 250), flourNeed(TUESDAY_MEAL, 125), flourNeed(MEAL_OF_B, 250)]

    await service.setRemoved(PRINCIPAL_A, FLOUR, { addedNeed: false, changedAt: EARLIER, isSet: true, needs })
    await service.setChecked(PRINCIPAL_A, FLOUR, { addedNeed: false, changedAt: LATER, isSet: false, needs })

    await expect(flourOf(service)).resolves.toStrictEqual([])
    await expect(service.list({ sessionId: 'session', userId: USER_B }, WEEK)).resolves.toMatchObject({ items: [{ status: 'TO_BUY' }, { status: 'TO_BUY' }] })
  })

  it('should add an ingredient by hand, keep its quantity on a replay, and bring it back after a removal', async ({ drizzleService }) => {
    expect.assertions(3)

    const service = await insertMeals(drizzleService)
    const added = { changedAt: EARLIER, quantity: new Decimal(100), unitCode: 'shop-g' }

    await service.setAdded(PRINCIPAL_A, FLOUR, added)
    await service.setAdded(PRINCIPAL_A, FLOUR, added)

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 475, status: 'TO_BUY' }])

    await service.setRemoved(PRINCIPAL_A, FLOUR, { addedNeed: true, changedAt: LATER, isSet: true, needs: [] })

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 375, status: 'TO_BUY' }])

    await service.setAdded(PRINCIPAL_A, FLOUR, { ...added, changedAt: LATER.add({ minutes: 1 }) })

    await expect(flourOf(service)).resolves.toStrictEqual([{ quantity: 475, status: 'TO_BUY' }])
  })

  it('should refuse an ingredient out of the catalogue and an unknown unit', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await insertMeals(drizzleService)

    await expect(service.setAdded(PRINCIPAL_A, UNKNOWN, { changedAt: EARLIER, quantity: null, unitCode: null })).rejects.toThrow(NotFoundException)
    await expect(service.setChecked(PRINCIPAL_A, FLOUR, {
      addedNeed: false,
      changedAt: EARLIER,
      isSet: true,
      needs: [{ mealPlanEntryId: MONDAY_MEAL, quantity: new Decimal(1), unitCode: 'shop-cup' }],
    })).rejects.toThrow(ProblemException)
  })
})
