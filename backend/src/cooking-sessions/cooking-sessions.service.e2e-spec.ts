import { NotFoundException } from '@nestjs/common'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { instantOfUuidv7 } from '../common/zod/client-id-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeStepTable } from '../database/schema/recipe-step-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { it } from '../testing/database-test.ts'

import { CookingSessionsRepository } from './cooking-sessions.repository.ts'
import { CookingSessionsService } from './cooking-sessions.service.ts'

import type { CookingProgress } from './cooking-session-schema.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000c0041'
const USER_B = '019b0f7e-0000-7000-8000-0000000c0042'
const PRINCIPAL_A = { sessionId: 'session', userId: USER_A }
const PRINCIPAL_B = { sessionId: 'session', userId: USER_B }

const FLOUR = '019b0f7e-0000-7000-8000-0000000f0041'
const EGG = '019b0f7e-0000-7000-8000-0000000f0042'
const PANCAKES = '019b0f7e-0000-7000-8000-0000000a0041'
const DELETED_RECIPE = '019b0f7e-0000-7000-8000-0000000a0042'
const UNKNOWN = '019b0f7e-0000-7000-8000-0000000a0049'

const SESSION = '019b0f7e-0001-7000-8000-0000000e0041'
const LATER_SESSION = '019b0f7e-0002-7000-8000-0000000e0042'

const DELETED_AT = Temporal.Instant.from('2026-12-19T10:00:00Z')
const zero = new Decimal(0)

// Minutes after the creation time the id of SESSION holds.
const afterCreation = (minutes: number) => {
  return instantOfUuidv7(SESSION).add({ minutes })
}

// Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertRecipes = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)
  const { database } = drizzleService

  await database.insert(unitTable).values(insertValues(unitTable, [{ abbreviation: 'g', code: 'cook-g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal(1) }]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'cook-grocery', label: 'Grocery', rank: 810 }]))
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'COOK_MAIN', label: 'Main course', rank: 820 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [{ id: FLOUR, name: 'Flour' }, { id: EGG, name: 'Eggs' }].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'cook-grocery', defaultUnitCode: 'cook-g', dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
  await transactions.write(PRINCIPAL_A, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
    await current.insert(recipeTable).values(insertValues(recipeTable, [
      { createdByUserId: USER_A, id: PANCAKES, difficulty: 1, dishTypeCode: 'COOK_MAIN', servings: 4, title: 'Pancakes' },
      { createdByUserId: USER_A, id: DELETED_RECIPE, deletedAt: DELETED_AT, difficulty: 1, dishTypeCode: 'COOK_MAIN', servings: 4, title: 'Waffles' },
    ]))
    await current.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, [
      { ingredientId: FLOUR, recipeId: PANCAKES, position: 1, quantity: new Decimal(250), unitCode: 'cook-g' },
      { ingredientId: EGG, recipeId: PANCAKES, position: 2, quantity: new Decimal(100), unitCode: 'cook-g' },
    ]))
    await current.insert(recipeStepTable).values(insertValues(recipeStepTable, [
      { recipeId: PANCAKES, instruction: 'Mix', position: 1 },
      { recipeId: PANCAKES, instruction: 'Cook', position: 2 },
    ]))
  })

  return {
    service: new CookingSessionsService(new CookingSessionsRepository(transactions), transactions),
    // Saves the recipe again, as its author does: its version goes up.
    saveRecipe: async () => {
      await transactions.write(PRINCIPAL_A, async () => {
        await transactions.current.update(recipeTable).set(updateSet(recipeTable, { title: 'Fluffy pancakes', version: 2 }))
          .where(queryCondition(eq(recipeTable.id, PANCAKES)))
      })
    },
  }
}

const progress = (overrides: Partial<CookingProgress> = {}): CookingProgress => {
  return { changedAt: afterCreation(1), checkedIngredientIds: [FLOUR], checkedStepPositions: [1], recipeVersion: 1, ...overrides }
}

const session = (overrides: object = {}) => {
  return {
    id: SESSION,
    recipeId: PANCAKES,
    abandonedAt: null,
    checkedIngredientIds: [],
    checkedStepPositions: [],
    finishedAt: null,
    recipeVersion: 1,
    servings: 4,
    ...overrides,
  }
}

// A started session of A on the pancakes, for 4.
const startSession = async (drizzleService: DrizzleService) => {
  const recipes = await insertRecipes(drizzleService)

  await recipes.service.create(PRINCIPAL_A, { id: SESSION, recipeId: PANCAKES, servings: 4 })

  return recipes
}

describe(CookingSessionsService, () => {
  describe('create', () => {
    it('should start a session on the current version of the recipe, and return it as it is now when sent again', async ({ drizzleService }) => {
      expect.assertions(2)

      const { service } = await insertRecipes(drizzleService)

      await expect(service.create(PRINCIPAL_A, { id: SESSION, recipeId: PANCAKES, servings: 4 })).resolves.toStrictEqual({ created: true, session: session() })

      await service.setProgress(PRINCIPAL_A, SESSION, progress())

      await expect(service.create(PRINCIPAL_A, { id: SESSION, recipeId: PANCAKES, servings: 4 })).resolves.toStrictEqual({
        created: false,
        session: session({ checkedIngredientIds: [FLOUR], checkedStepPositions: [1] }),
      })
    })

    it('should refuse an id another user took', async ({ drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await expect(service.create(PRINCIPAL_B, { id: SESSION, recipeId: PANCAKES, servings: 4 })).rejects.toStrictEqual(new ProblemException('id-conflict'))
    })

    it.for([UNKNOWN, DELETED_RECIPE])('should refuse the recipe %s', async (recipeId, { drizzleService }) => {
      expect.assertions(1)

      const { service } = await insertRecipes(drizzleService)

      await expect(service.create(PRINCIPAL_A, { id: SESSION, recipeId, servings: 4 })).rejects.toStrictEqual(
        new ProblemException('validation-failed', { errors: [{ detail: 'Unknown recipe', pointer: '/recipeId' }] }),
      )
    })
  })

  describe('findInProgress', () => {
    it('should find the latest session of the caller in progress for the recipe', async ({ drizzleService }) => {
      expect.assertions(2)

      const { service } = await startSession(drizzleService)

      await service.create(PRINCIPAL_A, { id: LATER_SESSION, recipeId: PANCAKES, servings: 2 })

      await expect(service.findInProgress(PRINCIPAL_A, PANCAKES)).resolves.toStrictEqual(session({ id: LATER_SESSION, servings: 2 }))
      await expect(service.findInProgress(PRINCIPAL_B, PANCAKES)).rejects.toBeInstanceOf(NotFoundException)
    })

    it.for(['abandon', 'finish'] as const)('should not find a session once its user did %s it', async (end, { drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await (end === 'abandon' ? service.abandon(PRINCIPAL_A, SESSION) : service.finish(PRINCIPAL_A, SESSION, afterCreation(1)))

      await expect(service.findInProgress(PRINCIPAL_A, PANCAKES)).rejects.toBeInstanceOf(NotFoundException)
    })

    it('should clear the checks made for an earlier version of the recipe', async ({ drizzleService }) => {
      expect.assertions(1)

      const { saveRecipe, service } = await startSession(drizzleService)

      await service.setProgress(PRINCIPAL_A, SESSION, progress())
      await saveRecipe()

      await expect(service.findInProgress(PRINCIPAL_A, PANCAKES)).resolves.toStrictEqual(session({ recipeVersion: 2 }))
    })
  })

  describe('setProgress', () => {
    it('should keep the most recent checks, whatever order they arrive in', async ({ drizzleService }) => {
      expect.assertions(2)

      const { service } = await startSession(drizzleService)
      const latest = session({ checkedIngredientIds: [FLOUR, EGG], checkedStepPositions: [1, 2] })

      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ changedAt: afterCreation(2), checkedIngredientIds: [FLOUR, EGG], checkedStepPositions: [1, 2] })))
        .resolves.toStrictEqual(latest)
      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress())).resolves.toStrictEqual(latest)
    })

    it('should apply the first checks, even sent in the millisecond the session was opened', async ({ drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ changedAt: afterCreation(0) })))
        .resolves.toStrictEqual(session({ checkedIngredientIds: [FLOUR], checkedStepPositions: [1] }))
    })

    it('should ignore checks made for another version, and replace those of an earlier version', async ({ drizzleService }) => {
      expect.assertions(2)

      const { saveRecipe, service } = await startSession(drizzleService)

      await service.setProgress(PRINCIPAL_A, SESSION, progress({ changedAt: afterCreation(2) }))
      await saveRecipe()

      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ changedAt: afterCreation(3), checkedIngredientIds: [EGG] })))
        .resolves.toStrictEqual(session({ recipeVersion: 2 }))
      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ checkedIngredientIds: [EGG], checkedStepPositions: [], recipeVersion: 2 })))
        .resolves.toStrictEqual(session({ checkedIngredientIds: [EGG], recipeVersion: 2 }))
    })

    it('should refuse an ingredient or a step the recipe does not have', async ({ drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ checkedIngredientIds: [FLOUR, UNKNOWN], checkedStepPositions: [3] }))).rejects.toStrictEqual(
        new ProblemException('validation-failed', {
          errors: [
            { detail: 'Not an ingredient of the recipe', pointer: '/checkedIngredientIds/1' },
            { detail: 'Not a step of the recipe', pointer: '/checkedStepPositions/0' },
          ],
        }),
      )
    })

    it.for(['abandon', 'finish'] as const)('should ignore checks sent once its user did %s the session', async (end, { drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await (end === 'abandon' ? service.abandon(PRINCIPAL_A, SESSION) : service.finish(PRINCIPAL_A, SESSION, afterCreation(1)))

      await expect(service.setProgress(PRINCIPAL_A, SESSION, progress({ changedAt: afterCreation(2) })))
        .resolves.toMatchObject({ checkedIngredientIds: [], checkedStepPositions: [] })
    })

    it('should not find the session of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await expect(service.setProgress(PRINCIPAL_B, SESSION, progress())).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('finish', () => {
    it('should finish the session once, at the client time capped at the server time', async ({ drizzleService }) => {
      expect.assertions(2)

      const { service } = await startSession(drizzleService)
      const finished = session({ finishedAt: afterCreation(1).toString({ fractionalSecondDigits: 3 }) })

      await expect(service.finish(PRINCIPAL_A, SESSION, afterCreation(1))).resolves.toStrictEqual(finished)
      await expect(service.finish(PRINCIPAL_A, SESSION, afterCreation(2))).resolves.toStrictEqual(finished)
    })
  })

  describe('abandon', () => {
    it('should succeed when sent again, and leave a finished session finished', async ({ drizzleService }) => {
      expect.assertions(3)

      const { service } = await startSession(drizzleService)

      await service.create(PRINCIPAL_A, { id: LATER_SESSION, recipeId: PANCAKES, servings: 4 })
      await service.finish(PRINCIPAL_A, LATER_SESSION, afterCreation(1))

      await expect(service.abandon(PRINCIPAL_A, SESSION)).resolves.toBeUndefined()
      await expect(service.abandon(PRINCIPAL_A, SESSION)).resolves.toBeUndefined()
      await expect(service.abandon(PRINCIPAL_A, LATER_SESSION)).resolves.toBeUndefined()
    })

    it('should not find the session of another user', async ({ drizzleService }) => {
      expect.assertions(1)

      const { service } = await startSession(drizzleService)

      await expect(service.abandon(PRINCIPAL_B, SESSION)).rejects.toBeInstanceOf(NotFoundException)
    })
  })
})
