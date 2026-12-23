import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { RecipeIdeasController } from './recipe-ideas.controller.ts'
import { RecipeIdeasService } from './recipe-ideas.service.ts'

const BUTTER = '019b0f7e-0000-7000-8000-0000000c0101'
const TODAY = '2026-12-23'
const URL = '/me/recipe-ideas'

const IDEAS = {
  items: [{
    id: '019b0f7e-0000-7000-8000-0000000b0101',
    cookDuration: 'PT10M',
    difficulty: 2,
    dishTypeCode: 'MAIN',
    photoUrl: null,
    prepDuration: 'PT15M',
    ratingAverage: 4.5,
    ratingCount: 2,
    title: 'Tomato soup',
  }],
}

const recipeIdeasService = { list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>() }

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(RecipeIdeasController, [{ provide: RecipeIdeasService, useValue: recipeIdeasService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(RecipeIdeasController, () => {
  it('should pass the date and the food preferences, and answer the ideas', async ({ app }) => {
    expect.assertions(3)

    recipeIdeasService.list.mockClear().mockResolvedValueOnce(IDEAS)

    const query = { diet: 'VEGETARIAN', excludedAllergens: 'GLUTEN', excludedIngredientIds: BUTTER, today: TODAY }
    const response = await app.inject({ method: 'GET', query, url: URL })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual(IDEAS)
    expect(recipeIdeasService.list.mock.calls[0]?.[1]).toStrictEqual({
      diet: 'VEGETARIAN',
      excludedAllergens: ['GLUTEN'],
      excludedIngredientIds: [BUTTER],
      today: Temporal.PlainDate.from(TODAY),
    })
  })

  it.for([
    { name: 'without a date', parameter: 'today', query: {} },
    { name: 'with a date and time', parameter: 'today', query: { today: '2026-12-23T10:00:00Z' } },
    { name: 'with an unknown diet', parameter: 'diet', query: { diet: 'OMNIVORE', today: TODAY } },
  ])('should refuse a request $name', async ({ parameter, query }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', query, url: URL })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ errors: [{ parameter }] })
  })
})
