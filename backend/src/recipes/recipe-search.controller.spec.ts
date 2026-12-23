import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { RecipeSearchController } from './recipe-search.controller.ts'
import { RecipeSearchService } from './recipe-search.service.ts'

const summary = {
  id: '019b0f7e-0000-7000-8000-00000000000a',
  cookDuration: 'PT10M',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: null,
  prepDuration: 'PT15M',
  ratingAverage: null,
  ratingCount: 0,
  title: 'Spaghetti',
}
const PRINCIPAL = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }
const ONION = '019b0f7e-0000-7000-8000-0000000c0001'
const TOMATO = '019b0f7e-0000-7000-8000-0000000c0002'
const recipeSearchService = {
  search: vi.fn<(...parameters: unknown[]) => Promise<unknown>>()
    .mockResolvedValue({ items: [{ ...summary, missingIngredientCount: null, score: 1 }], nextCursor: null, total: 1 }),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(RecipeSearchController, [{ provide: RecipeSearchService, useValue: recipeSearchService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /recipes', () => {
  it('should search the trimmed text by relevance by default, and answer only the fields of RecipeSearchPage', async ({ app }) => {
    expect.assertions(3)

    recipeSearchService.search.mockClear()

    const response = await app.inject({ method: 'GET', url: '/recipes?q=%20spaghetti%20&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { limit: 5, q: 'spaghetti', sort: 'RELEVANCE' }]])
    expect(response.json()).toStrictEqual({ items: [{ ...summary, missingIngredientCount: null }], nextCursor: null, total: 1 })
  })

  it('should pass the sort', async ({ app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: '/recipes?q=spaghetti&sort=RATING' })

    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { limit: 20, q: 'spaghetti', sort: 'RATING' }]])
  })

  it.for([
    { case: 'one ingredient, without text', ingredientIds: [ONION], query: `ingredientIds=${ONION}` },
    { case: 'repeated ingredients, sorted and once each', ingredientIds: [ONION, TOMATO], query: `ingredientIds=${TOMATO}&ingredientIds=${ONION}&ingredientIds=${TOMATO}` },
  ])('should search $case', async ({ ingredientIds, query }, { app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { ingredientIds, limit: 20, sort: 'RELEVANCE' }]])
  })

  it.for([
    { case: 'a diet', query: 'q=pasta&diet=VEGETARIAN', searched: { diet: 'VEGETARIAN' } },
    { case: 'repeated allergens, sorted and once each', query: 'q=pasta&excludedAllergens=LACTOSE&excludedAllergens=GLUTEN&excludedAllergens=LACTOSE', searched: { excludedAllergens: ['GLUTEN', 'LACTOSE'] } },
    { case: 'one excluded ingredient', query: `q=pasta&excludedIngredientIds=${ONION}`, searched: { excludedIngredientIds: [ONION] } },
  ])('should pass $case', async ({ query, searched }, { app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { ...searched, limit: 20, q: 'pasta', sort: 'RELEVANCE' }]])
  })

  it.for([
    { case: 'neither text nor ingredients', parameter: 'q', query: '' },
    { case: 'preferences without text nor ingredients', parameter: 'q', query: 'diet=VEGAN' },
    { case: 'an unknown diet', parameter: 'diet', query: 'q=pasta&diet=OMNIVORE' },
    { case: 'an unknown allergen', parameter: 'excludedAllergens', query: 'q=pasta&excludedAllergens=PEANUT' },
    { case: 'an excluded ingredient id that is not a uuid', parameter: 'excludedIngredientIds', query: 'q=pasta&excludedIngredientIds=onion' },
    { case: 'an ingredient id that is not a uuid', parameter: 'ingredientIds', query: 'ingredientIds=onion' },
    { case: 'more than 20 ingredients', parameter: 'ingredientIds', query: Array.from({ length: 21 }, (_, index) => {
      return `ingredientIds=019b0f7e-0000-7000-8000-${String(index).padStart(12, '0')}`
    }).join('&') },
    { case: 'a text of spaces', parameter: 'q', query: 'q=%20%20' },
    { case: 'a text of more than 100 characters', parameter: 'q', query: `q=${'a'.repeat(101)}` },
    { case: 'an unknown sort', parameter: 'sort', query: 'q=spaghetti&sort=NEWEST' },
  ])('should refuse $case', async ({ parameter, query }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter }] })
  })
})
