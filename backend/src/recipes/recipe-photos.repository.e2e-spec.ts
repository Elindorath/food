import { Buffer } from 'node:buffer'

import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { it } from '../testing/database-test.ts'

import { RecipesRepository } from './recipes.repository.ts'

const USER_A = '019b0f7e-0000-7000-8000-0000000a0081'
const USER_B = '019b0f7e-0000-7000-8000-0000000a0082'
const PRINCIPAL = { sessionId: 'session', userId: USER_A }
const RECIPE_1 = '019b0f7e-0000-7000-8000-0000000b0081'
const RECIPE_2 = '019b0f7e-0000-7000-8000-0000000b0082'
const PHOTO_A = '019b0f7e-0000-7000-8000-0000000d0081'
const PHOTO_B = '019b0f7e-0000-7000-8000-0000000d0082'
const UNKNOWN_PHOTO = '019b0f7e-0000-7000-8000-0000000d0083'

// A and B each sent a photo. A wrote both recipes; the first shows the photo of A.
const createRepository = async (drizzleService: DrizzleService) => {
  const { database } = drizzleService
  const content = { large: Buffer.from('large'), small: Buffer.from('small') }
  const recipe = { createdByUserId: USER_A, difficulty: 2, dishTypeCode: 'PHOTO_MAIN' }

  await database.insert(userTable).values(insertValues(userTable, [{ id: USER_A }, { id: USER_B }]))
  // Its code and rank differ from those of the other e2e files, whose transactions run at the same time.
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'PHOTO_MAIN', label: 'Main', rank: 810 }]))
  await database.insert(photoTable).values(insertValues(photoTable, [
    { createdByUserId: USER_A, id: PHOTO_A, ...content },
    { createdByUserId: USER_B, id: PHOTO_B, ...content },
  ]))
  await database.insert(recipeTable).values(insertValues(recipeTable, [
    { ...recipe, id: RECIPE_1, photoId: PHOTO_A, title: 'Tart' },
    { ...recipe, id: RECIPE_2, title: 'Soup' },
  ]))

  const transactions = new Transactions(drizzleService)

  return { repository: new RecipesRepository(drizzleService, transactions), transactions }
}

describe('photos of the recipes', () => {
  it.for([
    { photoId: PHOTO_B, recipeId: undefined, userId: USER_B, case: 'accept a photo the user sent, on no recipe', isUsable: true },
    { photoId: PHOTO_A, recipeId: RECIPE_1, userId: USER_A, case: 'accept the photo of the recipe itself', isUsable: true },
    { photoId: PHOTO_A, recipeId: RECIPE_2, userId: USER_A, case: 'refuse the photo of another recipe', isUsable: false },
    { photoId: PHOTO_B, recipeId: undefined, userId: USER_A, case: 'refuse a photo another user sent', isUsable: false },
    { photoId: UNKNOWN_PHOTO, recipeId: undefined, userId: USER_A, case: 'refuse an unknown photo', isUsable: false },
  ])('should $case', async ({ photoId, recipeId, userId, isUsable }, { drizzleService }) => {
    expect.assertions(1)

    const { repository, transactions } = await createRepository(drizzleService)

    await expect(transactions.read(async () => {
      return repository.isUsablePhoto(photoId, { recipeId, userId })
    })).resolves.toBe(isUsable)
  })

  it('should leave the recipe without photo once its photo is deleted', async ({ drizzleService }) => {
    expect.assertions(2)

    const { repository, transactions } = await createRepository(drizzleService)

    const document = await transactions.write(PRINCIPAL, async () => {
      await repository.deletePhoto(PHOTO_A)

      return repository.findDocument(RECIPE_1)
    })
    const photos = await drizzleService.database.select({ id: photoTable.id }).from(photoTable)

    expect(document?.recipe.photoId).toBeNull()
    expect(photos).toStrictEqual([{ id: PHOTO_B }])
  })
})
