import { NotFoundException } from '@nestjs/common'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipeRatingsRepository } from './recipe-ratings.repository.ts'
import { RecipeRatingsService } from './recipe-ratings.service.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0061'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0062'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const CRUMBLE = '019b0f7e-0000-7000-8000-0000000a0061'
const DELETED_RECIPE = '019b0f7e-0000-7000-8000-0000000a0062'
const UNKNOWN = '019b0f7e-0000-7000-8000-0000000a0069'

const EARLIER = Temporal.Instant.from('2026-12-20T10:00:00Z')
const LATER = Temporal.Instant.from('2026-12-20T11:00:00Z')
const DELETED_AT = Temporal.Instant.from('2026-12-19T10:00:00Z')

const UNRATED = { recipeId: CRUMBLE, ratingAverage: null, ratingCount: 0, remark: null, value: null }

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await drizzleService.database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'RATE_DESSERT', label: 'Dessert', rank: 1_010 }]))
  await transactions.write(PRINCIPAL_A, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { createdByUserId: USER_A, id: CRUMBLE, difficulty: 1, dishTypeCode: 'RATE_DESSERT', servings: 4, title: 'Crumble' },
      { createdByUserId: USER_A, id: DELETED_RECIPE, deletedAt: DELETED_AT, difficulty: 1, dishTypeCode: 'RATE_DESSERT', servings: 4, title: 'Tart' },
    ]))
  })

  return new RecipeRatingsService(new RecipeRatingsRepository(transactions), transactions)
}

describe(RecipeRatingsService, () => {
  it('should give the average of every user and the rating of the caller', async ({ drizzleService }) => {
    expect.assertions(3)

    const service = await insertRecipes(drizzleService)

    await expect(service.find(PRINCIPAL_A, CRUMBLE)).resolves.toStrictEqual(UNRATED)
    await expect(service.set(PRINCIPAL_A, CRUMBLE, { changedAt: EARLIER, remark: 'Less sugar', value: 4 }))
      .resolves.toStrictEqual({ recipeId: CRUMBLE, ratingAverage: 4, ratingCount: 1, remark: 'Less sugar', value: 4 })

    await service.set(PRINCIPAL_B, CRUMBLE, { changedAt: EARLIER, remark: null, value: 5 })

    await expect(service.find(PRINCIPAL_B, CRUMBLE)).resolves.toStrictEqual({ recipeId: CRUMBLE, ratingAverage: 4.5, ratingCount: 2, remark: null, value: 5 })
  })

  it('should keep the most recent change, a removal included', async ({ drizzleService }) => {
    expect.assertions(3)

    const service = await insertRecipes(drizzleService)

    await service.set(PRINCIPAL_A, CRUMBLE, { changedAt: LATER, remark: null, value: 2 })

    await expect(service.set(PRINCIPAL_A, CRUMBLE, { changedAt: EARLIER, remark: 'Perfect', value: 5 }))
      .resolves.toStrictEqual({ recipeId: CRUMBLE, ratingAverage: 2, ratingCount: 1, remark: null, value: 2 })
    await expect(service.set(PRINCIPAL_A, CRUMBLE, { changedAt: LATER.add({ seconds: 1 }), remark: null, value: null })).resolves.toStrictEqual(UNRATED)
    await expect(service.set(PRINCIPAL_A, CRUMBLE, { changedAt: LATER, remark: null, value: 3 })).resolves.toStrictEqual(UNRATED)
  })

  it('should not find a recipe absent or deleted', async ({ drizzleService }) => {
    expect.assertions(3)

    const service = await insertRecipes(drizzleService)

    await expect(service.find(PRINCIPAL_A, UNKNOWN)).rejects.toBeInstanceOf(NotFoundException)
    await expect(service.find(PRINCIPAL_A, DELETED_RECIPE)).rejects.toBeInstanceOf(NotFoundException)
    await expect(service.set(PRINCIPAL_A, DELETED_RECIPE, { changedAt: EARLIER, remark: null, value: 4 })).rejects.toBeInstanceOf(NotFoundException)
  })
})
