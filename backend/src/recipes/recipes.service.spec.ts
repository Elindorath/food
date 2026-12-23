import { HttpException, NotFoundException } from '@nestjs/common'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { assert, describe, expect, it, vi } from 'vitest'

import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { callsOf } from '../testing/calls-of.ts'
import { compileService } from '../testing/compile-service.ts'
import { createImmediateTransactions } from '../testing/immediate-transactions.ts'
import { rejectionOf } from '../testing/rejection-of.ts'

import { RecipesRepository } from './recipes.repository.ts'
import { RecipesService } from './recipes.service.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateRecipe, RecipePatch } from './recipe-schema.ts'

type RecipeDocument = NonNullable<AsyncReturnType<RecipesRepository['findDocument']>>

const AUTHOR = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-000000000001' }
const OTHER_USER = { sessionId: 'other', userId: '019b0f7e-0000-7000-8000-000000000002' }
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const OTHER_INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c2'

const input: CreateRecipe = {
  id: RECIPE_ID,
  description: undefined,
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [
    { ingredientId: INGREDIENT_ID, quantity: new Decimal('200'), unitCode: 'g' },
    { ingredientId: OTHER_INGREDIENT_ID, quantity: new Decimal('1.5'), unitCode: 'tbsp' },
  ],
  servings: 4,
  steps: [{ instruction: 'Bake.' }],
  title: 'Tart',
}

type ServiceOptions = {
  // No recipe has the id when it is looked up. `taken`: another recipe takes it before the insertion.
  creation?: 'free' | 'taken';
  // What `findDocument` reads.
  document?: RecipeDocument | undefined;
  // Whether the author sent the photo for this recipe.
  isUsablePhoto?: boolean;
  // What `updateRoot` returns: none when another write came first.
  nextVersion?: number | undefined;
  // `ingredientUnits` as `${ingredientId}:${unitCode}`.
  usable?: { dishTypeCodes: string[]; ingredientIds: string[]; ingredientUnits: string[]; unitCodes: string[]; };
}

const createDocument = (createdByUserId: string): RecipeDocument => {
  return {
    ingredients: [{ ingredientId: INGREDIENT_ID, quantity: new Decimal('200'), unitCode: 'g' }],
    recipe: {
      createdByUserId,
      id: RECIPE_ID,
      photoId: null,
      cookDuration: new Temporal.Duration(),
      createdAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
      deletedAt: null,
      description: null,
      difficulty: 2,
      dishTypeCode: 'MAIN',
      prepDuration: Temporal.Duration.from({ minutes: 20 }),
      servings: 4,
      title: 'Tart',
      updatedAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
      version: 3,
    },
    steps: [{ duration: null, instruction: 'Bake.' }],
  }
}

// An option given as `undefined` stays `undefined`.
const createService = async (options: ServiceOptions = {}) => {
  const document = 'document' in options ? options.document : createDocument(AUTHOR.userId)
  const nextVersion = 'nextVersion' in options ? options.nextVersion : 4
  const { creation, isUsablePhoto = true, usable = { dishTypeCodes: ['MAIN'], ingredientIds: [INGREDIENT_ID, OTHER_INGREDIENT_ID], ingredientUnits: [`${INGREDIENT_ID}:g`, `${OTHER_INGREDIENT_ID}:tbsp`], unitCodes: ['g', 'tbsp'] } } = options
  const repository = {
    deletePhoto: vi.fn<RecipesRepository['deletePhoto']>().mockResolvedValue(undefined),
    findDocument: vi.fn<RecipesRepository['findDocument']>().mockResolvedValue(document),
    findUsableReferences: vi.fn<RecipesRepository['findUsableReferences']>().mockResolvedValue({
      dishTypeCodes: new Set(usable.dishTypeCodes),
      ingredientIds: new Set(usable.ingredientIds),
      ingredientUnits: new Set(usable.ingredientUnits),
      unitCodes: new Set(usable.unitCodes),
    }),
    insertComponents: vi.fn<RecipesRepository['insertComponents']>().mockResolvedValue(undefined),
    insertIfAbsent: vi.fn<RecipesRepository['insertIfAbsent']>().mockResolvedValue(creation === 'taken' ? undefined : RECIPE_ID),
    isUsablePhoto: vi.fn<RecipesRepository['isUsablePhoto']>().mockResolvedValue(isUsablePhoto),
    markDeleted: vi.fn<RecipesRepository['markDeleted']>().mockResolvedValue(undefined),
    replaceComponents: vi.fn<RecipesRepository['replaceComponents']>().mockResolvedValue(undefined),
    updateRoot: vi.fn<RecipesRepository['updateRoot']>().mockResolvedValue(nextVersion),
  }
  const transactions = createImmediateTransactions()

  if (creation !== undefined) {
    repository.findDocument.mockResolvedValueOnce(undefined)
  }

  const service = await compileService(RecipesService, [
    { provide: RecipesRepository, useValue: repository },
    { provide: Transactions, useValue: transactions },
  ])

  return { repository, service, transactions }
}

const deletedDocument = (): RecipeDocument => {
  const document = createDocument(AUTHOR.userId)

  return { ...document, recipe: { ...document.recipe, deletedAt: Temporal.Instant.from('2026-12-11T11:00:00Z') } }
}

describe(RecipesService, () => {
  describe('find', () => {
    it('should return the recipe of another author with its version, read from one snapshot', async () => {
      expect.assertions(2)

      const { service, transactions } = await createService({ document: createDocument(OTHER_USER.userId) })

      await expect(service.find(RECIPE_ID)).resolves.toMatchObject({ recipe: { id: RECIPE_ID, title: 'Tart' }, version: 3 })
      expect(transactions.read).toHaveBeenCalledExactlyOnceWith(expect.any(Function))
    })

    it.for([
      { case: 'absent', document: undefined },
      { case: 'deleted', document: deletedDocument() },
    ])('should not find a recipe $case', async ({ document }) => {
      expect.assertions(1)

      const { service } = await createService({ document })

      await expect(service.find(RECIPE_ID)).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  describe('create', () => {
    it('should create the recipe of the principal, then its components, and return it with its version', async () => {
      expect.assertions(4)

      const { repository, service, transactions } = await createService({ creation: 'free' })

      const result = await service.create(AUTHOR, input)

      expect(transactions.write).toHaveBeenCalledExactlyOnceWith(AUTHOR, expect.any(Function))
      expect(callsOf(repository)).toStrictEqual(['findDocument', 'findUsableReferences', 'insertIfAbsent', 'insertComponents', 'findDocument'])
      expect(repository.insertIfAbsent.mock.calls).toStrictEqual([[{
        createdByUserId: AUTHOR.userId,
        id: RECIPE_ID,
        photoId: undefined,
        cookDuration: undefined,
        description: undefined,
        difficulty: 2,
        dishTypeCode: 'MAIN',
        prepDuration: undefined,
        servings: 4,
        title: 'Tart',
      }]])
      expect(result).toStrictEqual({
        created: true,
        recipe: {
          authorId: AUTHOR.userId,
          id: RECIPE_ID,
          photoId: null,
          cookDuration: 'PT0S',
          description: null,
          difficulty: 2,
          dishTypeCode: 'MAIN',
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

      const { repository, service } = await createService()

      const result = await service.create(AUTHOR, input)

      expect(callsOf(repository)).toStrictEqual(['findDocument', 'findDocument'])
      expect(result).toMatchObject({ created: false, version: 3 })
    })

    it('should return the recipe created with the same id at the same time', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ creation: 'taken' })

      await expect(service.create(AUTHOR, input)).resolves.toMatchObject({ created: false, version: 3 })
      expect(repository.insertComponents).not.toHaveBeenCalled()
    })

    it.for([
      { case: 'already', options: {} },
      { case: 'at the same time', options: { creation: 'taken' } },
    ] as const)('should refuse an id taken $case by the recipe of another author', async ({ options }) => {
      expect.assertions(1)

      const { service } = await createService(options)

      await expect(service.create(OTHER_USER, input)).rejects.toThrow(new ProblemException('id-conflict'))
    })

    it('should point at every reference that is unknown or retired, and insert nothing', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ creation: 'free', isUsablePhoto: false, usable: { dishTypeCodes: [], ingredientIds: [INGREDIENT_ID], ingredientUnits: [`${INGREDIENT_ID}:g`], unitCodes: ['g'] } })

      const error = await rejectionOf(service.create(AUTHOR, { ...input, photoId: PHOTO_ID }))

      assert.instanceOf(error, ProblemException)

      expect(error.toProblem()).toMatchObject({
        code: 'validation-failed',
        errors: [
          { detail: 'Unknown ingredient', pointer: '/ingredients/1/ingredientId' },
          { detail: 'Unknown unit', pointer: '/ingredients/1/unitCode' },
          { detail: 'Unknown dish type', pointer: '/dishTypeCode' },
          { detail: 'Not a photo the author sent for this recipe', pointer: '/photoId' },
        ],
      })
      expect(repository.insertIfAbsent).not.toHaveBeenCalled()
    })

    it('should point at a unit the ingredient is not measured in', async () => {
      expect.assertions(1)

      const usable = { dishTypeCodes: ['MAIN'], ingredientIds: [INGREDIENT_ID, OTHER_INGREDIENT_ID], ingredientUnits: [`${INGREDIENT_ID}:g`], unitCodes: ['g', 'tbsp'] }
      const { service } = await createService({ creation: 'free', usable })

      await expect(service.create(AUTHOR, input)).rejects.toMatchObject({ members: { errors: [{ detail: 'Not a unit of the ingredient', pointer: '/ingredients/1/unitCode' }] } })
    })
  })

  describe('update', () => {
    const patch: RecipePatch = { cookDuration: null, servings: 6, steps: [{ instruction: 'Bake longer.' }] }

    it('should write the members of the patch at the version read, replace the lists it gives, and return the recipe at its next version', async () => {
      expect.assertions(5)

      const { repository, service, transactions } = await createService()

      const result = await service.update(AUTHOR, { id: RECIPE_ID, patch, versions: [3] })
      const [id, version, changes] = repository.updateRoot.mock.calls[0] ?? []

      expect(transactions.write).toHaveBeenCalledExactlyOnceWith(AUTHOR, expect.any(Function))
      expect(callsOf(repository)).toStrictEqual(['findDocument', 'findUsableReferences', 'updateRoot', 'replaceComponents', 'findDocument'])
      expect({ id, changes: { ...changes, cookDuration: changes?.cookDuration?.toString() }, version }).toStrictEqual({
        id: RECIPE_ID,
        changes: { photoId: undefined, cookDuration: 'PT0S', description: undefined, difficulty: undefined, dishTypeCode: undefined, prepDuration: undefined, servings: 6, title: undefined },
        version: 3,
      })
      expect({ references: repository.findUsableReferences.mock.calls, replaced: repository.replaceComponents.mock.calls }).toStrictEqual({
        references: [[{ dishTypeCodes: [], ingredientIds: [], unitCodes: [] }]],
        replaced: [[RECIPE_ID, patch]],
      })
      expect(result).toMatchObject({ recipe: { authorId: AUTHOR.userId, id: RECIPE_ID }, version: 4 })
    })

    it('should return the recipe as it is, without writing, when the patch changes nothing, whatever the version', async () => {
      expect.assertions(2)

      const { repository, service } = await createService()
      const unchanged: RecipePatch = {
        cookDuration: null,
        description: null,
        dishTypeCode: 'MAIN',
        ingredients: [{ ingredientId: INGREDIENT_ID, quantity: new Decimal('200.00'), unitCode: 'g' }],
        prepDuration: Temporal.Duration.from({ minutes: 20 }),
        steps: [{ duration: undefined, instruction: 'Bake.' }],
        title: 'Tart',
      }

      const result = await service.update(AUTHOR, { id: RECIPE_ID, patch: unchanged, versions: [1] })

      expect(callsOf(repository)).toStrictEqual(['findDocument'])
      expect(result).toMatchObject({ recipe: { id: RECIPE_ID, title: 'Tart' }, version: 3 })
    })

    it.for([
      { case: 'at a version the author did not read', nextVersion: 4, versions: [2] },
      { case: 'when another write came after the read', nextVersion: undefined, versions: [3] },
    ])('should refuse with a 412 a patch $case, and replace no list', async ({ nextVersion, versions }) => {
      expect.assertions(2)

      const { repository, service } = await createService({ nextVersion })

      const error = await rejectionOf(service.update(AUTHOR, { id: RECIPE_ID, patch, versions }))

      assert.instanceOf(error, HttpException)

      expect(error.getStatus()).toBe(412)
      expect(repository.replaceComponents).not.toHaveBeenCalled()
    })

    it('should refuse the recipe of another author, even with a patch that changes nothing', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ document: createDocument(OTHER_USER.userId) })

      await expect(service.update(AUTHOR, { id: RECIPE_ID, patch: {}, versions: [3] })).rejects.toThrow(new ProblemException('recipe-author-required'))
      expect(callsOf(repository)).toStrictEqual(['findDocument'])
    })

    it.for([
      { case: 'absent', document: undefined },
      { case: 'deleted', document: deletedDocument() },
    ])('should not find a recipe $case', async ({ document }) => {
      expect.assertions(1)

      const { service } = await createService({ document })

      await expect(service.update(AUTHOR, { id: RECIPE_ID, patch, versions: [3] })).rejects.toBeInstanceOf(NotFoundException)
    })

    it('should point at the unknown references the patch gives, and write nothing', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ usable: { dishTypeCodes: [], ingredientIds: [], ingredientUnits: [], unitCodes: ['tbsp'] } })

      const error = await rejectionOf(service.update(AUTHOR, {
        id: RECIPE_ID,
        patch: { dishTypeCode: 'SNACK', ingredients: [{ ingredientId: OTHER_INGREDIENT_ID, quantity: new Decimal('1'), unitCode: 'tbsp' }] },
        versions: [3],
      }))

      assert.instanceOf(error, ProblemException)

      expect(error.toProblem()).toMatchObject({
        errors: [
          { detail: 'Unknown ingredient', pointer: '/ingredients/0/ingredientId' },
          { detail: 'Unknown dish type', pointer: '/dishTypeCode' },
        ],
      })
      expect(repository.updateRoot).not.toHaveBeenCalled()
    })
  })

  describe('delete', () => {
    it.for([
      { case: 'a recipe', document: createDocument(AUTHOR.userId) },
      { case: 'a recipe already deleted', document: deletedDocument() },
    ])('should mark deleted $case of the principal', async ({ document }) => {
      expect.assertions(2)

      const { repository, service, transactions } = await createService({ document })

      await service.delete(AUTHOR, RECIPE_ID)

      expect(transactions.write).toHaveBeenCalledExactlyOnceWith(AUTHOR, expect.any(Function))
      expect(repository.markDeleted.mock.calls).toStrictEqual([[RECIPE_ID]])
    })

    it('should refuse the recipe of another author', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ document: createDocument(OTHER_USER.userId) })

      await expect(service.delete(AUTHOR, RECIPE_ID)).rejects.toThrow(new ProblemException('recipe-author-required'))
      expect(repository.markDeleted).not.toHaveBeenCalled()
    })

    it('should not find a recipe that does not exist', async () => {
      expect.assertions(1)

      const { service } = await createService({ document: undefined })

      await expect(service.delete(AUTHOR, RECIPE_ID)).rejects.toBeInstanceOf(NotFoundException)
    })
  })
})
