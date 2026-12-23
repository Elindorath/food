import { randomBytes } from 'node:crypto'

import { NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { PageCursors } from '../common/api/page-cursors.ts'
import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { mealPlanEntryTable } from '../database/schema/meal-plan-entry-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { it } from '../testing/database-test.ts'

import { MealPlanRepository } from './meal-plan.repository.ts'
import { MealPlanService } from './meal-plan.service.ts'

import type { CreateMealPlanEntry, MealPlanEntry } from './meal-plan-schema.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0001'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0002'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const STARTER = '019b0f7e-0000-7000-8000-0000000d0001'
const MAIN = '019b0f7e-0000-7000-8000-0000000d0002'
const OLD = '019b0f7e-0000-7000-8000-0000000d0003'
const DELETED = '019b0f7e-0000-7000-8000-0000000d0004'

// In the order of their creation, which the timestamps of their ids give.
const MEAL_1 = '019b0f7e-0001-7000-8000-0000000e0001'
const MEAL_2 = '019b0f7e-0002-7000-8000-0000000e0002'
const MEAL_3 = '019b0f7e-0003-7000-8000-0000000e0003'
const MEAL_4 = '019b0f7e-0004-7000-8000-0000000e0004'
const MEAL_5 = '019b0f7e-0005-7000-8000-0000000e0005'

const KEY_LENGTH = 32
const MONDAY = Temporal.PlainDate.from('2026-12-21')
const TUESDAY = MONDAY.add({ days: 1 })
const WEEK = { from: MONDAY, to: MONDAY.add({ days: 6 }) }
const RETIREMENT = Temporal.Instant.from('2026-12-01T00:00:00Z')

// Time of a change `offset` after the creation of MEAL_1, which its id holds.
const afterCreation = (offset: Temporal.DurationLike) => {
  return instantOfUuidv7(MEAL_1).add(offset)
}

const createService = (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const pageCursors = new PageCursors(new ConfigService({ api: { cursorKeys: [new Uint8Array(randomBytes(KEY_LENGTH))] } }))

  return new MealPlanService(new MealPlanRepository(transactions), transactions, pageCursors)
}

const deleteStew = async (drizzleService: DrizzleService) => {
  await drizzleService.database.update(recipeTable).set(updateSet(recipeTable, { deletedAt: RETIREMENT }))
    .where(queryCondition(eq(recipeTable.id, DELETED)))
}

const idsOf = (entries: MealPlanEntry[]) => {
  return entries.map(({ id }) => {
    return id
  })
}

/*
 * A starter, a main course and a recipe of a retired dish type, then a deleted main course.
 * Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
 */
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await drizzleService.database.insert(dishTypeTable).values(insertValues(dishTypeTable, [
    { code: 'PLAN_STARTER', label: 'Starter', rank: 310 },
    { code: 'PLAN_MAIN', label: 'Main course', rank: 320 },
    { code: 'PLAN_OLD', label: 'Old', rank: 300, retiredAt: RETIREMENT },
  ]))
  await transactions.write(PRINCIPAL_A, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { createdByUserId: USER_A, id: STARTER, difficulty: 1, dishTypeCode: 'PLAN_STARTER', title: 'Soup' },
      { createdByUserId: USER_A, id: MAIN, difficulty: 2, dishTypeCode: 'PLAN_MAIN', title: 'Risotto' },
      { createdByUserId: USER_A, id: OLD, difficulty: 2, dishTypeCode: 'PLAN_OLD', title: 'Pie' },
      { createdByUserId: USER_B, id: DELETED, difficulty: 3, dishTypeCode: 'PLAN_MAIN', title: 'Stew' },
    ]))
  })

  return createService(drizzleService)
}

// Every page of the week, `limit` meals at a time.
const listAll = async (service: MealPlanService, limit: number, cursor?: string): Promise<string[]> => {
  const page = await service.list(PRINCIPAL_A, { ...WEEK, cursor, limit })

  return page.nextCursor === null ? idsOf(page.items) : [...idsOf(page.items), ...(await listAll(service, limit, page.nextCursor))]
}

const meal = (id: string, overrides: Partial<CreateMealPlanEntry> = {}): CreateMealPlanEntry => {
  return { id, recipeId: MAIN, date: MONDAY, servings: 2, slot: 'DINNER', ...overrides }
}

// Monday dinner: a main course, a meal of a retired dish type, then a starter. Monday lunch, Tuesday, next Monday, and a meal of B.
const planWeek = async (drizzleService: DrizzleService) => {
  const service = await insertRecipes(drizzleService)

  for (const [principal, entry] of [
    [PRINCIPAL_A, meal(MEAL_1)],
    [PRINCIPAL_A, meal(MEAL_2, { recipeId: OLD })],
    [PRINCIPAL_A, meal(MEAL_3, { date: TUESDAY, slot: 'LUNCH' })],
    [PRINCIPAL_A, meal(MEAL_4, { recipeId: STARTER })],
    [PRINCIPAL_A, meal(MEAL_5, { slot: 'LUNCH' })],
    [PRINCIPAL_A, meal('019b0f7e-0006-7000-8000-0000000e0006', { date: MONDAY.add({ days: 7 }) })],
    [PRINCIPAL_B, meal('019b0f7e-0007-7000-8000-0000000e0007')],
  ] as const) {
    // eslint-disable-next-line no-await-in-loop -- The meals are created one after the other.
    await service.create(principal, entry)
  }

  return service
}

describe(MealPlanService, () => {
  describe('create', () => {
    it('should plan the recipe and return the meal with its recipe', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await expect(service.create(PRINCIPAL_A, meal(MEAL_1))).resolves.toMatchObject({
        created: true,
        entry: { id: MEAL_1, date: '2026-12-21', recipe: { id: MAIN, dishTypeCode: 'PLAN_MAIN', title: 'Risotto' }, recipeArchived: false, servings: 2, slot: 'DINNER' },
      })
    })

    it('should generate an id when none is proposed', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)
      const { created, entry } = await service.create(PRINCIPAL_A, meal(MEAL_1, { id: undefined }))

      expect({ created, isUuidv7: entry.id.charAt(14) === '7' }).toStrictEqual({ created: true, isUuidv7: true })
    })

    it('should return the meal as it is now when its creator sends its id again', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ seconds: 1 }), servings: 4 })

      await expect(service.create(PRINCIPAL_A, meal(MEAL_1, { recipeId: STARTER }))).resolves.toMatchObject({
        created: false,
        entry: { id: MEAL_1, recipe: { id: MAIN }, servings: 4 },
      })
    })

    it('should refuse an id taken by another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_B, meal(MEAL_1))

      await expect(service.create(PRINCIPAL_A, meal(MEAL_1))).rejects.toStrictEqual(new ProblemException('id-conflict'))
    })

    it('should not bring back a meal removed since its creation', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.delete(PRINCIPAL_A, MEAL_1)

      await expect(service.create(PRINCIPAL_A, meal(MEAL_1))).rejects.toBeInstanceOf(NotFoundException)
    })

    it.for([
      { recipeId: '019b0f7e-0000-7000-8000-0000000d0009', case: 'unknown' },
      { recipeId: DELETED, case: 'deleted' },
    ])('should refuse a recipe $case', async ({ recipeId }, { drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await deleteStew(drizzleService)

      await expect(service.create(PRINCIPAL_A, meal(MEAL_1, { recipeId }))).rejects.toStrictEqual(
        new ProblemException('validation-failed', { errors: [{ detail: 'Unknown recipe', pointer: '/recipeId' }] }),
      )
    })
  })

  describe('update', () => {
    it('should date the changes of the meal from the time its id holds', async ({ drizzleService }) => {
      expect.assertions(2)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))

      await expect(service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ milliseconds: -1 }), servings: 6 })).resolves.toMatchObject({ servings: 2 })
      await expect(service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ milliseconds: 1 }), servings: 6 })).resolves.toMatchObject({ servings: 6 })
    })

    it('should move the meal only on a more recent change', async ({ drizzleService }) => {
      expect.assertions(3)

      const service = await insertRecipes(drizzleService)
      const move = { changedAt: afterCreation({ minutes: 2 }), date: TUESDAY, slot: 'LUNCH' } as const

      await service.create(PRINCIPAL_A, meal(MEAL_1))

      await expect(service.update(PRINCIPAL_A, MEAL_1, move)).resolves.toMatchObject({ date: '2026-12-22', slot: 'LUNCH' })
      await expect(service.update(PRINCIPAL_A, MEAL_1, { ...move, date: MONDAY })).resolves.toMatchObject({ date: '2026-12-22' })
      await expect(service.update(PRINCIPAL_A, MEAL_1, { ...move, changedAt: afterCreation({ minutes: 1 }), date: MONDAY })).resolves.toMatchObject({ date: '2026-12-22' })
    })

    it('should decide the servings apart from the placement', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ minutes: 2 }), date: TUESDAY, slot: 'LUNCH' })

      await expect(service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ minutes: 1 }), date: MONDAY, servings: 5, slot: 'DINNER' })).resolves.toMatchObject({
        date: '2026-12-22',
        servings: 5,
        slot: 'LUNCH',
      })
    })

    it('should store a change from the future at the time of the server', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.update(PRINCIPAL_A, MEAL_1, { changedAt: Temporal.Instant.from('2100-01-01T00:00:00Z'), servings: 3 })

      const [row] = await drizzleService.database.select({ servingsChangedAt: mealPlanEntryTable.servingsChangedAt })
        .from(mealPlanEntryTable)
        .where(queryCondition(eq(mealPlanEntryTable.id, MEAL_1)))

      expect(Temporal.Instant.compare(row?.servingsChangedAt ?? RETIREMENT, Temporal.Now.instant())).toBeLessThanOrEqual(0)
    })

    it('should not find a removed meal', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.delete(PRINCIPAL_A, MEAL_1)

      await expect(service.update(PRINCIPAL_A, MEAL_1, { changedAt: afterCreation({ minutes: 1 }), servings: 3 })).rejects.toBeInstanceOf(NotFoundException)
    })

    it('should not find a meal of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))

      await expect(service.update(PRINCIPAL_B, MEAL_1, { changedAt: afterCreation({ minutes: 1 }), servings: 3 })).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('delete', () => {
    it('should remove the meal, and succeed when sent again', async ({ drizzleService }) => {
      expect.assertions(2)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))
      await service.delete(PRINCIPAL_A, MEAL_1)

      await expect(service.delete(PRINCIPAL_A, MEAL_1)).resolves.toBeUndefined()
      await expect(service.list(PRINCIPAL_A, { ...WEEK, limit: 20 })).resolves.toStrictEqual({ items: [], nextCursor: null })
    })

    it('should not find a meal of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1))

      await expect(service.delete(PRINCIPAL_B, MEAL_1)).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('list', () => {
    it('should list the meals of the week by day, slot, then dish type rank, retired dish types last', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await planWeek(drizzleService)
      const { items } = await service.list(PRINCIPAL_A, { ...WEEK, limit: 20 })

      expect(idsOf(items)).toStrictEqual([MEAL_5, MEAL_4, MEAL_1, MEAL_2, MEAL_3])
    })

    it('should give the same meals page by page', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await planWeek(drizzleService)

      await expect(listAll(service, 2)).resolves.toStrictEqual([MEAL_5, MEAL_4, MEAL_1, MEAL_2, MEAL_3])
    })

    it('should list only the meals of a recipe when asked, and refuse a cursor of another recipe', async ({ drizzleService }) => {
      expect.assertions(2)

      const service = await planWeek(drizzleService)
      const { items } = await service.list(PRINCIPAL_A, { ...WEEK, recipeId: MAIN, limit: 20 })
      const { nextCursor } = await service.list(PRINCIPAL_A, { ...WEEK, recipeId: MAIN, limit: 1 })

      expect(idsOf(items)).toStrictEqual([MEAL_5, MEAL_1, MEAL_3])
      await expect(service.list(PRINCIPAL_A, { ...WEEK, recipeId: STARTER, cursor: nextCursor ?? undefined, limit: 1 })).rejects.toBeInstanceOf(ProblemException)
    })

    it('should refuse a cursor of another range', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await planWeek(drizzleService)
      const { nextCursor } = await service.list(PRINCIPAL_A, { ...WEEK, limit: 1 })

      await expect(service.list(PRINCIPAL_A, { ...WEEK, cursor: nextCursor ?? undefined, limit: 1, to: TUESDAY })).rejects.toBeInstanceOf(ProblemException)
    })

    it('should mark the meal of a deleted recipe archived', async ({ drizzleService }) => {
      expect.assertions(1)

      const service = await insertRecipes(drizzleService)

      await service.create(PRINCIPAL_A, meal(MEAL_1, { recipeId: DELETED }))
      await deleteStew(drizzleService)

      await expect(service.list(PRINCIPAL_A, { ...WEEK, limit: 20 })).resolves.toMatchObject({ items: [{ id: MEAL_1, recipe: { id: DELETED }, recipeArchived: true }] })
    })
  })
})
