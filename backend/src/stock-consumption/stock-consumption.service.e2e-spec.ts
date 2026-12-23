import { randomBytes } from 'node:crypto'

import { NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { PageCursors } from '../common/api/page-cursors.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { stockItemTable } from '../database/schema/stock-item-table.ts'
import { storageLocationKindTable } from '../database/schema/storage-location-kind-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { ShoppingListRepository } from '../shopping-list/shopping-list.repository.ts'
import { ShoppingListService } from '../shopping-list/shopping-list.service.ts'
import { StockRepository } from '../stock/stock.repository.ts'
import { StockService } from '../stock/stock.service.ts'
import { it } from '../testing/database-test.ts'

import { StockConsumptionRepository } from './stock-consumption.repository.ts'
import { StockConsumptionService } from './stock-consumption.service.ts'

import type { CreateStockConsumption } from './stock-consumption-schema.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0031'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0032'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const FLOUR = '019b0f7e-0000-7000-8000-0000000f0031'
const EGG = '019b0f7e-0000-7000-8000-0000000f0032'
const BUTTER = '019b0f7e-0000-7000-8000-0000000f0033'
const UNKNOWN = '019b0f7e-0000-7000-8000-0000000f0039'
const PANCAKES = '019b0f7e-0000-7000-8000-0000000a0031'
const DELETED_RECIPE = '019b0f7e-0000-7000-8000-0000000a0032'

const OLD_FLOUR = '019b0f7e-0001-7000-8000-0000000b0031'
const NEW_FLOUR = '019b0f7e-0002-7000-8000-0000000b0032'
const EGGS = '019b0f7e-0003-7000-8000-0000000b0033'
const SOME_BUTTER = '019b0f7e-0004-7000-8000-0000000b0034'
const FLOUR_OF_B = '019b0f7e-0005-7000-8000-0000000b0035'

const CONSUMPTION = '019b0f7e-0006-7000-8000-0000000d0031'
const CONSUMPTION_OF_B = '019b0f7e-0007-7000-8000-0000000d0032'

const COUNTED = Temporal.Instant.from('2026-12-19T10:00:00Z')
const COOKED = Temporal.Instant.from('2026-12-20T12:00:00Z')
const KEY_LENGTH = 32
const zero = new Decimal(0)

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertCatalogue = async (database: DrizzleService['database']) => {
  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'cons-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) },
    { abbreviation: 'kg', code: 'cons-kg', dimension: 'MASS' as const, label: 'kilogram', toBase: new Decimal(1_000) },
    { abbreviation: 'pc', code: 'cons-piece', dimension: 'COUNT' as const, label: 'piece', toBase: null },
  ]))
  await database.insert(storageLocationKindTable).values(insertValues(storageLocationKindTable, [{ code: 'cons-pantry', label: 'Pantry', rank: 710 }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'cons-grocery', label: 'Grocery', rank: 720 }]))
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'CONS_MAIN', label: 'Main course', rank: 720 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: FLOUR, name: 'Flour' },
    { id: EGG, name: 'Eggs' },
    { id: BUTTER, name: 'Butter' },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'cons-grocery', defaultUnitCode: 'cons-g', dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
}

// Pancakes for 4, and in the stock of A: flour in two batches, eggs, butter of unknown quantity. B has flour.
const insertStock = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await insertCatalogue(drizzleService.database)
  await transactions.write(PRINCIPAL_A, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { createdByUserId: USER_A, id: PANCAKES, difficulty: 1, dishTypeCode: 'CONS_MAIN', servings: 4, title: 'Pancakes' },
      { createdByUserId: USER_A, id: DELETED_RECIPE, deletedAt: COUNTED, difficulty: 1, dishTypeCode: 'CONS_MAIN', servings: 4, title: 'Waffles' },
    ]))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, [
      { ingredientId: FLOUR, recipeId: PANCAKES, position: 1, quantity: new Decimal(250), unitCode: 'cons-g' },
      { ingredientId: EGG, recipeId: PANCAKES, position: 2, quantity: new Decimal(4), unitCode: 'cons-piece' },
      { ingredientId: BUTTER, recipeId: PANCAKES, position: 3, quantity: new Decimal(50), unitCode: 'cons-g' },
    ]))
    await current.insert(stockItemTable).values(insertValues(stockItemTable, [
      { id: OLD_FLOUR, ingredientId: FLOUR, userId: USER_A, bestBefore: Temporal.PlainDate.from('2026-12-25'), quantity: new Decimal('0.2'), unitCode: 'cons-kg' },
      { id: NEW_FLOUR, ingredientId: FLOUR, userId: USER_A, quantity: new Decimal(500), unitCode: 'cons-g' },
      { id: EGGS, ingredientId: EGG, userId: USER_A, quantity: new Decimal(6), unitCode: 'cons-piece' },
      { id: SOME_BUTTER, ingredientId: BUTTER, userId: USER_A, quantity: null, unitCode: null },
      { id: FLOUR_OF_B, ingredientId: FLOUR, userId: USER_B, quantity: new Decimal(1_000), unitCode: 'cons-g' },
    ].map((batch) => {
      return { bestBefore: null, ...batch, bestBeforeChangedAt: COUNTED, locationChangedAt: COUNTED, locationCode: 'cons-pantry', quantityChangedAt: COUNTED }
    })))
  })

  const pageCursors = new PageCursors(new ConfigService({ api: { cursorKeys: [new Uint8Array(randomBytes(KEY_LENGTH))] } }))

  return {
    consumptions: new StockConsumptionService(new StockConsumptionRepository(transactions), transactions),
    shopping: new ShoppingListService(new ShoppingListRepository(transactions), transactions),
    stock: new StockService(new StockRepository(transactions), transactions, pageCursors),
    // What the shopping list subtracts from the needs.
    shoppingStock: async () => {
      const repository = new ShoppingListRepository(transactions)

      return transactions.read(async () => {
        return repository.findStock(USER_A, [FLOUR, EGG, BUTTER])
      })
    },
  }
}

const pancakes = (overrides: Partial<CreateStockConsumption> = {}): CreateStockConsumption => {
  return {
    id: CONSUMPTION,
    recipeId: PANCAKES,
    items: [
      { ingredientId: FLOUR, quantity: new Decimal(375), unitCode: 'cons-g' },
      { ingredientId: EGG, quantity: new Decimal(6), unitCode: 'cons-piece' },
    ],
    occurredAt: COOKED,
    ...overrides,
  }
}

// What is left of each batch the stock of `principal` lists, with its unit.
const quantities = async (stock: StockService, principal = PRINCIPAL_A) => {
  const { items } = await stock.list(principal, { cursor: undefined, limit: 100 })

  return Object.fromEntries(items.map(({ id, quantity, unitCode }) => {
    return [id, [quantity, unitCode]]
  }))
}

describe(StockConsumptionService, () => {
  describe('recipeStock', () => {
    it('should give, for the servings, what the stock holds and lacks of each ingredient, and what cooking takes', async ({ drizzleService }) => {
      expect.assertions(1)

      const { consumptions, shopping } = await insertStock(drizzleService)

      await shopping.setRecipeNeeds(PRINCIPAL_A, { recipeId: PANCAKES, changedAt: COOKED, items: [{ ingredientId: EGG, quantity: new Decimal(2), unitCode: 'cons-piece' }] })

      await expect(consumptions.recipeStock(PRINCIPAL_A, PANCAKES, 8)).resolves.toStrictEqual({
        items: [
          { ingredientId: FLOUR, name: 'Flour', inShoppingList: false, inStock: 700, isStaple: false, missing: 0, needed: 500, take: 500, unitCode: 'cons-g' },
          { ingredientId: EGG, name: 'Eggs', inShoppingList: true, inStock: 6, isStaple: false, missing: 2, needed: 8, take: 6, unitCode: 'cons-piece' },
          { ingredientId: BUTTER, name: 'Butter', inShoppingList: false, inStock: 0, isStaple: false, missing: 0, needed: 100, take: 0, unitCode: 'cons-g' },
        ],
      })
    })

    it.for([UNKNOWN, DELETED_RECIPE])('should not find the recipe %s', async (recipeId, { drizzleService }) => {
      expect.assertions(1)

      const { consumptions } = await insertStock(drizzleService)

      await expect(consumptions.recipeStock(PRINCIPAL_A, recipeId, 4)).rejects.toThrow(NotFoundException)
    })
  })

  describe('create', () => {
    it('should take from the batch to use first, hide the empty ones, and leave the stock of others alone', async ({ drizzleService }) => {
      expect.assertions(4)

      const { consumptions, shoppingStock, stock } = await insertStock(drizzleService)

      await expect(consumptions.create(PRINCIPAL_A, pancakes())).resolves.toStrictEqual({
        consumption: { id: CONSUMPTION, recipeId: PANCAKES, occurredAt: '2026-12-20T12:00:00.000Z' },
        created: true,
      })
      await expect(quantities(stock)).resolves.toStrictEqual({ [NEW_FLOUR]: [325, 'cons-g'], [SOME_BUTTER]: [null, null] })
      await expect(shoppingStock()).resolves.toMatchObject([{ ingredientId: FLOUR, unitCode: 'cons-g' }, { ingredientId: BUTTER, quantity: null }])
      await expect(quantities(stock, PRINCIPAL_B)).resolves.toStrictEqual({ [FLOUR_OF_B]: [1_000, 'cons-g'] })
    })

    it('should return the consumption sent again without taking twice, and refuse an id of another user', async ({ drizzleService }) => {
      expect.assertions(3)

      const { consumptions, stock } = await insertStock(drizzleService)

      await consumptions.create(PRINCIPAL_A, pancakes())

      await expect(consumptions.create(PRINCIPAL_A, pancakes())).resolves.toMatchObject({ created: false })
      await expect(quantities(stock)).resolves.toStrictEqual({ [NEW_FLOUR]: [325, 'cons-g'], [SOME_BUTTER]: [null, null] })
      await expect(consumptions.create(PRINCIPAL_B, pancakes())).rejects.toStrictEqual(new ProblemException('id-conflict'))
    })

    it('should refuse an unknown recipe, ingredient and unit together, and accept a deleted recipe', async ({ drizzleService }) => {
      expect.assertions(2)

      const { consumptions } = await insertStock(drizzleService)
      const unknown = pancakes({ recipeId: UNKNOWN, items: [{ ingredientId: UNKNOWN, quantity: new Decimal(1), unitCode: 'cons-cup' }] })

      await expect(consumptions.create(PRINCIPAL_A, unknown)).rejects.toStrictEqual(new ProblemException('validation-failed', {
        errors: [
          { detail: 'Unknown recipe', pointer: '/recipeId' },
          { detail: 'Unknown ingredient', pointer: '/items/0/ingredientId' },
          { detail: 'Unknown unit', pointer: '/items/0/unitCode' },
        ],
      }))
      await expect(consumptions.create(PRINCIPAL_A, pancakes({ recipeId: DELETED_RECIPE }))).resolves.toMatchObject({ created: true })
    })

    it.for([
      { case: 'before', countedAt: '2026-12-20T11:00:00Z', left: [275, 'cons-g'] },
      { case: 'after', countedAt: '2026-12-20T13:00:00Z', left: [450, 'cons-g'] },
    ])('should count the consumption on a count made $case it', async ({ countedAt, left }, { drizzleService }) => {
      expect.assertions(1)

      const { consumptions, stock } = await insertStock(drizzleService)

      await consumptions.create(PRINCIPAL_A, pancakes())
      await stock.update(PRINCIPAL_A, NEW_FLOUR, { changedAt: Temporal.Instant.from(countedAt), quantity: new Decimal(450), unitCode: 'cons-g' })

      await expect(quantities(stock)).resolves.toMatchObject({ [NEW_FLOUR]: left })
    })
  })

  describe('cancel', () => {
    it('should put back what the consumption took, succeed again, and refuse it sent again', async ({ drizzleService }) => {
      expect.assertions(3)

      const { consumptions, stock } = await insertStock(drizzleService)

      await consumptions.create(PRINCIPAL_A, pancakes())
      await consumptions.cancel(PRINCIPAL_A, CONSUMPTION)
      await consumptions.cancel(PRINCIPAL_A, CONSUMPTION)

      await expect(quantities(stock)).resolves.toStrictEqual({
        [EGGS]: [6, 'cons-piece'],
        [NEW_FLOUR]: [500, 'cons-g'],
        [OLD_FLOUR]: [0.2, 'cons-kg'],
        [SOME_BUTTER]: [null, null],
      })
      await expect(consumptions.create(PRINCIPAL_A, pancakes())).rejects.toThrow(NotFoundException)
      await expect(consumptions.recipeStock(PRINCIPAL_A, PANCAKES, 4)).resolves.toMatchObject({ items: [{ inStock: 700 }, { inStock: 6 }, { inStock: 0 }] })
    })

    it('should not find a consumption of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const { consumptions } = await insertStock(drizzleService)

      await consumptions.create(PRINCIPAL_B, pancakes({ id: CONSUMPTION_OF_B, items: [{ ingredientId: FLOUR, quantity: new Decimal(100), unitCode: 'cons-g' }] }))

      await expect(consumptions.cancel(PRINCIPAL_A, CONSUMPTION_OF_B)).rejects.toThrow(NotFoundException)
    })
  })
})
