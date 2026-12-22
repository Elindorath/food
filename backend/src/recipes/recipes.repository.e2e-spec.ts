import { asc, sortKeys } from 'drizzle-pg-dialect/asc-desc/asc-desc'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { eqAny } from 'drizzle-pg-dialect/eq-any/eq-any'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { insertValues, updateSet } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import { durationSchema } from '../common/zod/duration-schema.ts'
import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { cookingMethodTable } from '../database/schema/cooking-method-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { recipeCookingMethodTable } from '../database/schema/recipe-cooking-method-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeRatingTable } from '../database/schema/recipe-rating-table.ts'
import { recipeStepTable } from '../database/schema/recipe-step-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { savedRecipeTable } from '../database/schema/saved-recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipesRepository } from './recipes.repository.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000a0001'
const USER_B = '019b0f7e-0000-7000-8000-0000000a0002'
const PRINCIPAL = { sessionId: 'session', userId: USER_A }

// In the order of their creation.
const RECIPE_A1 = '019b0f7e-0000-7000-8000-0000000b0001'
const RECIPE_B1 = '019b0f7e-0000-7000-8000-0000000b0002'
const RECIPE_B2 = '019b0f7e-0000-7000-8000-0000000b0003'
const RECIPE_A2 = '019b0f7e-0000-7000-8000-0000000b0004'
const RECIPE_A3 = '019b0f7e-0000-7000-8000-0000000b0005'

const LEEK = '019b0f7e-0000-7000-8000-0000000f0001'
const CREAM = '019b0f7e-0000-7000-8000-0000000f0002'
const UNKNOWN_INGREDIENT = '019b0f7e-0000-7000-8000-0000000f0003'
const RETIREMENT = Temporal.Instant.from('2026-12-01T00:00:00Z')
const RATED_AT = Temporal.Instant.from('2026-12-01T20:00:00Z')

const createRepository = (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  return { repository: new RecipesRepository(drizzleService, transactions), transactions }
}

const idsOf = (summaries: Array<{ id: string; }>) => {
  return summaries.map(({ id }) => {
    return id
  })
}

// A main course, and a starter retired. Codes and ranks differ from those of the other e2e files, whose transactions run at the same time.
const insertDishTypes = async (drizzleService: DrizzleService) => {
  await drizzleService.database.insert(dishTypeTable).values(insertValues(dishTypeTable, [
    { code: 'MAIN_COURSE', label: 'Main course', rank: 120 },
    { code: 'OLD_STARTER', label: 'Starter', rank: 110, retiredAt: RETIREMENT },
  ]))
}

// A wrote A1 to A3 and deleted A2; B wrote B1, saved by A, and B2. A1 has two ratings.
const insertRecipes = async (drizzleService: DrizzleService) => {
  const { repository, transactions } = createRepository(drizzleService)

  await insertDishTypes(drizzleService)
  await transactions.write(PRINCIPAL, async () => {
    const { current } = transactions

    await current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))

    for (const [id, createdByUserId] of [[RECIPE_A1, USER_A], [RECIPE_B1, USER_B], [RECIPE_B2, USER_B], [RECIPE_A2, USER_A], [RECIPE_A3, USER_A]] as const) {
      // eslint-disable-next-line no-await-in-loop -- The recipes are created one after the other.
      await repository.insertIfAbsent({ createdByUserId, id, difficulty: 2, dishTypeCode: 'MAIN_COURSE', title: id })
    }

    await current.update(recipeTable).set(updateSet(recipeTable, { deletedAt: RETIREMENT }))
      .where(queryCondition(eq(recipeTable.id, RECIPE_A2)))
    await current.insert(savedRecipeTable).values(insertValues(savedRecipeTable, [{ recipeId: RECIPE_B1, userId: USER_A }]))
    await current.insert(recipeRatingTable).values(insertValues(recipeRatingTable, [
      { recipeId: RECIPE_A1, userId: USER_A, changedAt: RATED_AT, value: 4 },
      { recipeId: RECIPE_A1, userId: USER_B, changedAt: RATED_AT, value: 5 },
    ]))
  })
}

const insertReferences = async (drizzleService: DrizzleService) => {
  const { database } = drizzleService
  const zero = new Decimal('0')

  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'ml', code: 'ml', dimension: 'VOLUME' as const, label: 'milliliter', toBase: new Decimal('1') },
    { abbreviation: 'cup', code: 'cup', dimension: 'VOLUME' as const, label: 'cup', retiredAt: RETIREMENT, toBase: new Decimal('240') },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'produce', label: 'Produce', rank: 10 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: LEEK, name: 'Leek' },
    { id: CREAM, name: 'Cream' },
  ].map((ingredient) => {
    return { ...ingredient, carbs: zero, defaultAisleCode: 'produce', defaultUnitCode: 'ml', dietRank: 0, fat: zero, fiber: zero, kcal: zero, protein: zero }
  })))
}

describe(RecipesRepository, () => {
  describe('findSummariesOf', () => {
    it('should read the recipes the user wrote or saved, still not deleted, newest first', async ({ drizzleService }) => {
      expect.assertions(1)

      await insertRecipes(drizzleService)

      const summaries = await createRepository(drizzleService).repository.findSummariesOf(USER_A, { afterId: undefined, limit: 21 })

      expect(idsOf(summaries)).toStrictEqual([RECIPE_A3, RECIPE_B1, RECIPE_A1])
    })

    it('should start after the last recipe of the previous page', async ({ drizzleService }) => {
      expect.assertions(1)

      await insertRecipes(drizzleService)

      const summaries = await createRepository(drizzleService).repository.findSummariesOf(USER_A, { afterId: RECIPE_A3, limit: 21 })

      expect(idsOf(summaries)).toStrictEqual([RECIPE_B1, RECIPE_A1])
    })

    it('should give the average and the count of the ratings of each recipe', async ({ drizzleService }) => {
      expect.assertions(1)

      await insertRecipes(drizzleService)

      const summaries = await createRepository(drizzleService).repository.findSummariesOf(USER_A, { afterId: undefined, limit: 21 })

      expect(summaries.map(({ id, averageRating, ratingCount }) => {
        return { id, averageRating: averageRating?.toString(), ratingCount }
      })).toStrictEqual([
        { id: RECIPE_A3, averageRating: undefined, ratingCount: 0 },
        { id: RECIPE_B1, averageRating: undefined, ratingCount: 0 },
        { id: RECIPE_A1, averageRating: '4.5', ratingCount: 2 },
      ])
    })
  })

  describe('insertIfAbsent', () => {
    it('should insert the recipe and return its id, and insert nothing when its id is taken', async ({ drizzleService }) => {
      expect.assertions(2)

      const { repository, transactions } = createRepository(drizzleService)

      await insertDishTypes(drizzleService)

      const insertedIds = await transactions.write(PRINCIPAL, async () => {
        await transactions.current.insert(userTable).values(insertValues(userTable, [{ id: USER_A }]))

        const first = await repository.insertIfAbsent({ createdByUserId: USER_A, id: RECIPE_A1, difficulty: 2, dishTypeCode: 'MAIN_COURSE', title: 'Tart' })
        const second = await repository.insertIfAbsent({ createdByUserId: USER_A, id: RECIPE_A1, difficulty: 3, dishTypeCode: 'MAIN_COURSE', title: 'Other tart' })

        return [first, second]
      })
      const document = await transactions.read(async () => {
        return repository.findDocument(RECIPE_A1)
      })

      expect(insertedIds).toStrictEqual([RECIPE_A1, undefined])
      expect(document?.recipe).toMatchObject({ difficulty: 2, title: 'Tart' })
    })

    it('should refuse to write outside a transaction', async ({ drizzleService }) => {
      expect.assertions(1)

      await expect(createRepository(drizzleService).repository.insertIfAbsent({ createdByUserId: USER_A, difficulty: 2, dishTypeCode: 'MAIN_COURSE', title: 'Tart' })).rejects.toThrow('No open transaction')
    })
  })

  describe('insertComponents', () => {
    it('should keep ingredients and steps in their order, numbered from 1', async ({ drizzleService }) => {
      expect.assertions(3)

      const { repository, transactions } = createRepository(drizzleService)

      await insertReferences(drizzleService)
      await insertRecipes(drizzleService)
      await transactions.write(PRINCIPAL, async () => {
        await repository.insertComponents(RECIPE_A3, {
          ingredients: [
            { ingredientId: LEEK, quantity: new Decimal('2'), unitCode: 'ml' },
            { ingredientId: CREAM, quantity: new Decimal('20.5'), unitCode: 'ml' },
          ],
          steps: [{ duration: undefined, instruction: 'Cut.' }, { duration: Temporal.Duration.from({ minutes: 5 }), instruction: 'Cook.' }],
        })
      })

      const document = await transactions.read(async () => {
        return repository.findDocument(RECIPE_A3)
      })
      const positions = await drizzleService.database
        .select({ position: recipeStepTable.position })
        .from(recipeStepTable)
        .where(queryCondition(eq(recipeStepTable.recipeId, RECIPE_A3)))
        .orderBy(sortKeys(asc(recipeStepTable.position)))

      expect(document?.ingredients.map(({ ingredientId, quantity, unitCode }) => {
        return { ingredientId, quantity: quantity.toString(), unitCode }
      })).toStrictEqual([
        { ingredientId: LEEK, quantity: '2', unitCode: 'ml' },
        { ingredientId: CREAM, quantity: '20.5', unitCode: 'ml' },
      ])
      expect(document?.steps.map(({ duration, instruction }) => {
        return { duration: duration?.toString(), instruction }
      })).toStrictEqual([{ duration: undefined, instruction: 'Cut.' }, { duration: 'PT5M', instruction: 'Cook.' }])
      expect(positions).toStrictEqual([{ position: 1 }, { position: 2 }])
    })

    it('should insert nothing for empty lists', async ({ drizzleService }) => {
      expect.assertions(1)

      const { repository, transactions } = createRepository(drizzleService)

      await insertRecipes(drizzleService)
      await transactions.write(PRINCIPAL, async () => {
        await repository.insertComponents(RECIPE_A3, { ingredients: [], steps: [] })
      })

      const ingredients = await drizzleService.database
        .select({ recipeId: recipeIngredientTable.recipeId })
        .from(recipeIngredientTable)

      expect(ingredients).toStrictEqual([])
    })
  })

  describe('findUsableReferences', () => {
    it('should keep every listed ingredient with its units, and the units and dish types not retired', async ({ drizzleService }) => {
      expect.assertions(1)

      const { repository, transactions } = createRepository(drizzleService)

      await insertReferences(drizzleService)
      await insertDishTypes(drizzleService)

      await drizzleService.database.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, [
        { ingredientId: LEEK, unitCode: 'ml' },
        { ingredientId: CREAM, unitCode: 'cup' },
      ]))

      const references = await transactions.read(async () => {
        return repository.findUsableReferences({
          dishTypeCodes: ['MAIN_COURSE', 'OLD_STARTER', 'DESSERT'],
          ingredientIds: [LEEK, UNKNOWN_INGREDIENT],
          unitCodes: ['ml', 'cup', 'oz'],
        })
      })

      expect(references).toStrictEqual({
        dishTypeCodes: new Set(['MAIN_COURSE']),
        ingredientIds: new Set([LEEK]),
        ingredientUnits: new Set([`${LEEK}:ml`]),
        unitCodes: new Set(['ml']),
      })
    })
  })

  describe('findDocument', () => {
    it('should find no document for a recipe that does not exist', async ({ drizzleService }) => {
      expect.assertions(1)

      const { repository, transactions } = createRepository(drizzleService)

      await expect(transactions.read(async () => {
        return repository.findDocument(RECIPE_A1)
      })).resolves.toBeUndefined()
    })
  })

  describe('updateRoot', () => {
    it('should write the changes and the next version while the recipe is at the version read, and nothing after', async ({ drizzleService }) => {
      expect.assertions(2)

      const { repository, transactions } = createRepository(drizzleService)

      await insertRecipes(drizzleService)

      const versions = await transactions.write(PRINCIPAL, async () => {
        return [
          await repository.updateRoot(RECIPE_A1, 1, { servings: 6, title: 'Leek tart' }),
          await repository.updateRoot(RECIPE_A1, 1, { title: 'Other tart' }),
        ]
      })
      const document = await transactions.read(async () => {
        return repository.findDocument(RECIPE_A1)
      })

      expect(versions).toStrictEqual([2, undefined])
      expect(document?.recipe).toMatchObject({ difficulty: 2, servings: 6, title: 'Leek tart', version: 2 })
    })

    it.for(['PT90M', 'P1W1DT61.5S', 'PT0.0000019S'])('should read back %s as durationSchema gives it', async (value, { drizzleService }) => {
      expect.assertions(1)

      const { repository, transactions } = createRepository(drizzleService)

      await insertRecipes(drizzleService)
      await transactions.write(PRINCIPAL, async () => {
        await repository.updateRoot(RECIPE_A1, 1, { cookDuration: Temporal.Duration.from(value) })
      })

      const document = await transactions.read(async () => {
        return repository.findDocument(RECIPE_A1)
      })

      expect(document?.recipe.cookDuration.toString()).toBe(durationSchema.parse(value).toString())
    })
  })

  describe('replaceComponents', () => {
    it('should replace the lists given and keep the others, cooking methods included', async ({ drizzleService }) => {
      expect.assertions(2)

      const { repository, transactions } = createRepository(drizzleService)

      await insertReferences(drizzleService)
      await insertRecipes(drizzleService)
      await drizzleService.database.insert(cookingMethodTable).values(insertValues(cookingMethodTable, [{ code: 'oven', label: 'Oven' }]))
      await transactions.write(PRINCIPAL, async () => {
        await transactions.current.insert(recipeCookingMethodTable).values(insertValues(recipeCookingMethodTable, [{ recipeId: RECIPE_A3, methodCode: 'oven' }]))
        await repository.insertComponents(RECIPE_A3, {
          ingredients: [{ ingredientId: LEEK, quantity: new Decimal('2'), unitCode: 'ml' }],
          steps: [{ duration: undefined, instruction: 'Cut.' }],
        })
        await repository.replaceComponents(RECIPE_A3, { ingredients: [{ ingredientId: CREAM, quantity: new Decimal('1'), unitCode: 'ml' }], steps: undefined })
      })

      const document = await transactions.read(async () => {
        return repository.findDocument(RECIPE_A3)
      })
      const methods = await drizzleService.database.select({ methodCode: recipeCookingMethodTable.methodCode }).from(recipeCookingMethodTable)

      expect({
        ingredientIds: document?.ingredients.map(({ ingredientId }) => {
          return ingredientId
        }),
        steps: document?.steps.map(({ instruction }) => {
          return instruction
        }),
      }).toStrictEqual({ ingredientIds: [CREAM], steps: ['Cut.'] })
      expect(methods).toStrictEqual([{ methodCode: 'oven' }])
    })
  })

  describe('markDeleted', () => {
    it('should mark the recipe deleted, keeping the time of a first deletion', async ({ drizzleService }) => {
      expect.assertions(2)

      const { repository, transactions } = createRepository(drizzleService)

      await insertRecipes(drizzleService)
      await transactions.write(PRINCIPAL, async () => {
        await repository.markDeleted(RECIPE_A1)
        await repository.markDeleted(RECIPE_A2)
      })

      const rows = await drizzleService.database
        .select({ id: recipeTable.id, deletedAt: recipeTable.deletedAt })
        .from(recipeTable)
        .where(queryCondition(eqAny(recipeTable.id, [RECIPE_A1, RECIPE_A2])))
        .orderBy(sortKeys(asc(recipeTable.id)))

      expect(rows[0]?.deletedAt).not.toBeNull()
      expect(rows[1]?.deletedAt?.toString()).toBe(RETIREMENT.toString())
    })
  })
})
