import { describe, expect, it, vi } from 'vitest'

import { Transactions } from '../database/transactions.ts'
import { callsOf } from '../testing/calls-of.ts'
import { compileService } from '../testing/compile-service.ts'
import { createImmediateTransactions } from '../testing/immediate-transactions.ts'

import { RecipesRepository } from './recipes.repository.ts'
import { RecipesService } from './recipes.service.ts'

import type { AsyncReturnType } from 'type-fest'

type RecipeDocument = NonNullable<AsyncReturnType<RecipesRepository['findDocument']>>

const AUTHOR = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-000000000001' }
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const OTHER_PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d2'

// A recipe of the author, at version 3, showing `PHOTO_ID`.
const recipeWithPhoto: RecipeDocument = {
  ingredients: [],
  recipe: {
    createdByUserId: AUTHOR.userId,
    id: RECIPE_ID,
    photoId: PHOTO_ID,
    cookDuration: new Temporal.Duration(),
    createdAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
    deletedAt: null,
    description: null,
    difficulty: 2,
    dishTypeCode: 'MAIN',
    prepDuration: new Temporal.Duration(),
    servings: 4,
    title: 'Tart',
    updatedAt: Temporal.Instant.from('2026-12-11T10:00:00Z'),
    version: 3,
  },
  steps: [],
}

const createService = async () => {
  const repository = {
    deletePhoto: vi.fn<RecipesRepository['deletePhoto']>().mockResolvedValue(undefined),
    findDocument: vi.fn<RecipesRepository['findDocument']>().mockResolvedValue(recipeWithPhoto),
    findUsableReferences: vi.fn<RecipesRepository['findUsableReferences']>().mockResolvedValue({
      dishTypeCodes: new Set(),
      ingredientIds: new Set(),
      ingredientUnits: new Set(),
      unitCodes: new Set(),
    }),
    isUsablePhoto: vi.fn<RecipesRepository['isUsablePhoto']>().mockResolvedValue(true),
    markDeleted: vi.fn<RecipesRepository['markDeleted']>().mockResolvedValue(undefined),
    replaceComponents: vi.fn<RecipesRepository['replaceComponents']>().mockResolvedValue(undefined),
    updateRoot: vi.fn<RecipesRepository['updateRoot']>().mockResolvedValue(4),
  }
  const service = await compileService(RecipesService, [
    { provide: RecipesRepository, useValue: repository },
    { provide: Transactions, useValue: createImmediateTransactions() },
  ])

  return { repository, service }
}

describe('photo of a recipe', () => {
  it.for([
    { photoId: OTHER_PHOTO_ID, case: 'delete the photo it replaces', deleted: [[PHOTO_ID]] },
    { photoId: null, case: 'delete the photo it removes', deleted: [[PHOTO_ID]] },
    { photoId: undefined, case: 'keep the photo it leaves out', deleted: [] },
  ])('should, in an update, $case', async ({ photoId, deleted }) => {
    expect.assertions(2)

    const { repository, service } = await createService()

    await service.update(AUTHOR, { id: RECIPE_ID, patch: { photoId, servings: 6 }, versions: [3] })

    expect(repository.updateRoot.mock.calls[0]?.[2].photoId).toBe(photoId)
    expect(repository.deletePhoto.mock.calls).toStrictEqual(deleted)
  })

  it('should stay when an update gives it again, whatever the version', async () => {
    expect.assertions(2)

    const { repository, service } = await createService()

    await expect(service.update(AUTHOR, { id: RECIPE_ID, patch: { photoId: PHOTO_ID }, versions: [1] })).resolves.toMatchObject({
      recipe: { photoId: PHOTO_ID, photoUrl: `/photos/${PHOTO_ID}?size=large` },
    })
    expect(callsOf(repository)).toStrictEqual(['findDocument'])
  })

  it('should be deleted with the recipe', async () => {
    expect.assertions(1)

    const { repository, service } = await createService()

    await service.delete(AUTHOR, RECIPE_ID)

    expect(repository.deletePhoto.mock.calls).toStrictEqual([[PHOTO_ID]])
  })
})
