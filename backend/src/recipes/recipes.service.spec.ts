import { NotFoundException } from '@nestjs/common'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { assert, describe, expect, it, vi } from 'vitest'

import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'

import { RecipesRepository } from './recipes.repository.ts'
import { RecipesService } from './recipes.service.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateRecipe } from './recipe-schema.ts'

type RecipeDocument = NonNullable<AsyncReturnType<RecipesRepository['findDocument']>>

const AUTHOR = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-000000000001' }
const OTHER_USER = { sessionId: 'other', userId: '019b0f7e-0000-7000-8000-000000000002' }
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const OTHER_INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const CATEGORY_ID = '019b0f7e-0000-7000-8000-0000000000d1'

const input: CreateRecipe = {
  id: RECIPE_ID,
  categoryIds: [CATEGORY_ID],
  description: undefined,
  difficulty: 2,
  ingredients: [
    { ingredientId: INGREDIENT_ID, quantity: new Decimal('200'), unitCode: 'g' },
    { ingredientId: OTHER_INGREDIENT_ID, quantity: new Decimal('1.5'), unitCode: 'tbsp' },
  ],
  servings: 4,
  steps: [{ instruction: 'Bake.' }],
  title: 'Tart',
}

// Names of the called methods of `repository`, in the order of the calls.
const callsOf = (repository: { [name: string]: { mock: { invocationCallOrder: number[]; }; }; }) => {
  return Object.entries(repository)
    .flatMap(([name, method]) => {
      return method.mock.invocationCallOrder.map((order) => {
        return { name, order }
      })
    })
    .toSorted((first, second) => {
      return first.order - second.order
    })
    .map(({ name }) => {
      return name
    })
}

const createDocument = (createdByUserId: string): RecipeDocument => {
  return {
    categoryIds: [CATEGORY_ID],
    ingredients: [{ ingredientId: INGREDIENT_ID, quantity: new Decimal('200'), unitCode: 'g' }],
    recipe: {
      createdByUserId,
      id: RECIPE_ID,
      cookDuration: new Temporal.Duration(),
      createdAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
      deletedAt: null,
      description: null,
      difficulty: 2,
      photoUrl: null,
      prepDuration: Temporal.Duration.from({ minutes: 20 }),
      servings: 4,
      title: 'Tart',
      updatedAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
      version: 3,
    },
    steps: [{ duration: null, instruction: 'Bake.' }],
  }
}

const createReader = async (document: RecipeDocument | undefined) => {
  const findDocument = vi.fn<RecipesRepository['findDocument']>().mockResolvedValue(document)
  const transactions = createTransactions()

  const service = await compileService(RecipesService, [
    { provide: RecipesRepository, useValue: { findDocument } },
    { provide: Transactions, useValue: transactions },
  ])

  return { service, transactions }
}

// `replay`: the id is already taken.
const createService = async ({ replay = false, usable = { categoryIds: [CATEGORY_ID], ingredientIds: [INGREDIENT_ID, OTHER_INGREDIENT_ID], unitCodes: ['g', 'tbsp'] } } = {}) => {
  const repository = {
    findDocument: vi.fn<RecipesRepository['findDocument']>().mockResolvedValue(createDocument(AUTHOR.userId)),
    findUsableReferences: vi.fn<RecipesRepository['findUsableReferences']>().mockResolvedValue({
      categoryIds: new Set(usable.categoryIds),
      ingredientIds: new Set(usable.ingredientIds),
      unitCodes: new Set(usable.unitCodes),
    }),
    insertComponents: vi.fn<RecipesRepository['insertComponents']>().mockResolvedValue(undefined),
    insertIfAbsent: vi.fn<RecipesRepository['insertIfAbsent']>().mockResolvedValue(replay ? undefined : RECIPE_ID),
  }
  const transactions = createTransactions()
  const service = await compileService(RecipesService, [
    { provide: RecipesRepository, useValue: repository },
    { provide: Transactions, useValue: transactions },
  ])

  return { repository, service, transactions }
}

// Runs the work in no transaction: `Transactions` has its own tests.
const createTransactions = () => {
  return {
    read: vi.fn<Transactions['read']>(async (work) => {
      return work()
    }),
    write: vi.fn<Transactions['write']>(async (_principal, work) => {
      return work()
    }),
  }
}

const rejectionOf = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return error
  }

  return undefined
}

describe(RecipesService, () => {
  describe('find', () => {
    it('should return the recipe of another author with its version, read from one snapshot', async () => {
      expect.assertions(2)

      const { service, transactions } = await createReader(createDocument(OTHER_USER.userId))

      await expect(service.find(RECIPE_ID)).resolves.toMatchObject({ recipe: { id: RECIPE_ID, title: 'Tart' }, version: 3 })
      expect(transactions.read).toHaveBeenCalledExactlyOnceWith(expect.any(Function))
    })

    it.for([
      { case: 'absent', document: undefined },
      { case: 'deleted', document: { ...createDocument(AUTHOR.userId), recipe: { ...createDocument(AUTHOR.userId).recipe, deletedAt: Temporal.Instant.from('2026-12-11T11:00:00Z') } } },
    ])('should not find a recipe $case', async ({ document }) => {
      expect.assertions(1)

      const { service } = await createReader(document)

      await expect(service.find(RECIPE_ID)).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('create', () => {
    it('should create the recipe of the principal, then its components, and return it with its version', async () => {
      expect.assertions(4)

      const { repository, service, transactions } = await createService()

      const result = await service.create(AUTHOR, input)

      expect(transactions.write).toHaveBeenCalledExactlyOnceWith(AUTHOR, expect.any(Function))
      expect(callsOf(repository)).toStrictEqual(['insertIfAbsent', 'findUsableReferences', 'insertComponents', 'findDocument'])
      expect(repository.insertIfAbsent.mock.calls).toStrictEqual([[{
        createdByUserId: AUTHOR.userId,
        id: RECIPE_ID,
        cookDuration: undefined,
        description: undefined,
        difficulty: 2,
        prepDuration: undefined,
        servings: 4,
        title: 'Tart',
      }]])
      expect(result).toStrictEqual({
        created: true,
        recipe: {
          id: RECIPE_ID,
          categoryIds: [CATEGORY_ID],
          cookDuration: 'PT0S',
          description: null,
          difficulty: 2,
          ingredients: [{ ingredientId: INGREDIENT_ID, quantity: 200, unitCode: 'g' }],
          photoUrl: null,
          prepDuration: 'PT20M',
          servings: 4,
          steps: [{ duration: null, instruction: 'Bake.' }],
          title: 'Tart',
        },
        version: 3,
      })
    })

    it('should return the recipe as it is now when its author sends the same id again, without checking references', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ replay: true })

      const result = await service.create(AUTHOR, input)

      expect(callsOf(repository)).toStrictEqual(['insertIfAbsent', 'findDocument'])
      expect(result).toMatchObject({ created: false, version: 3 })
    })

    it('should refuse an id taken by the recipe of another author', async () => {
      expect.assertions(1)

      const { service } = await createService({ replay: true })

      await expect(service.create(OTHER_USER, input)).rejects.toThrow(new ProblemException('id-conflict'))
    })

    it('should point at every reference that is unknown or retired, and insert no component', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ usable: { categoryIds: [], ingredientIds: [INGREDIENT_ID], unitCodes: ['g'] } })

      const error = await rejectionOf(service.create(AUTHOR, input))

      assert.instanceOf(error, ProblemException)

      expect(error.toProblem()).toMatchObject({
        code: 'validation-failed',
        errors: [
          { detail: 'Unknown ingredient', pointer: '/ingredients/1/ingredientId' },
          { detail: 'Unknown unit', pointer: '/ingredients/1/unitCode' },
          { detail: 'Unknown category', pointer: '/categoryIds/0' },
        ],
      })
      expect(repository.insertComponents).not.toHaveBeenCalled()
    })
  })
})
