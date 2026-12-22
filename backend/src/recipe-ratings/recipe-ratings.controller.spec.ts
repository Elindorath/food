import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { RecipeRatingsController } from './recipe-ratings.controller.ts'
import { RecipeRatingsService } from './recipe-ratings.service.ts'

const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000a0071'
const CHANGED_AT = '2026-12-22T10:00:00.000Z'
const RATING = { recipeId: RECIPE_ID, ratingAverage: 4.5, ratingCount: 2, remark: 'Less sugar', value: 4 }
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const recipeRatingsService = {
  find: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  set: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(RecipeRatingsController, [{ provide: RecipeRatingsService, useValue: recipeRatingsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(RecipeRatingsController, () => {
  describe('find (GET /me/recipes/:recipeId/rating)', () => {
    it('should answer the rating of the recipe', async ({ app }) => {
      expect.assertions(3)

      recipeRatingsService.find.mockClear().mockResolvedValueOnce(RATING)

      const response = await app.inject({ method: 'GET', url: `/me/recipes/${RECIPE_ID}/rating` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(RATING)
      expect(recipeRatingsService.find.mock.calls).toStrictEqual([[principal, RECIPE_ID]])
    })
  })

  describe('set (PUT /me/recipes/:recipeId/rating)', () => {
    it('should pass the trimmed rating and its time, and answer the rating as it is now', async ({ app }) => {
      expect.assertions(3)

      recipeRatingsService.set.mockClear().mockResolvedValueOnce(RATING)

      const response = await app.inject({ method: 'PUT', payload: { changedAt: CHANGED_AT, remark: ' Less sugar ', value: 4 }, url: `/me/recipes/${RECIPE_ID}/rating` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(RATING)
      expect(recipeRatingsService.set.mock.calls).toStrictEqual([[principal, RECIPE_ID, { changedAt: Temporal.Instant.from(CHANGED_AT), remark: 'Less sugar', value: 4 }]])
    })

    it.for([
      { payload: { changedAt: CHANGED_AT, remark: 'Less sugar', value: null }, pointer: '/remark' },
      { payload: { changedAt: CHANGED_AT, remark: null, value: 6 }, pointer: '/value' },
      { payload: { changedAt: CHANGED_AT, remark: '  ', value: 4 }, pointer: '/remark' },
      { payload: { remark: null, value: 4 }, pointer: '/changedAt' },
    ])('should refuse $payload at $pointer', async ({ payload, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'PUT', payload, url: `/me/recipes/${RECIPE_ID}/rating` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer }] })
    })
  })
})
