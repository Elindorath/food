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
    { case: 'repeated dish types, sorted and once each', query: 'q=pasta&dishTypeCodes=MAIN&dishTypeCodes=DESSERT&dishTypeCodes=MAIN', searched: { dishTypeCodes: ['DESSERT', 'MAIN'] } },
    { case: 'a maximal difficulty', query: 'q=pasta&maxDifficulty=3', searched: { maxDifficulty: 3 } },
    { case: 'a minimal rating', query: 'q=pasta&minRating=4', searched: { minRating: 4 } },
    { case: 'repeated required ingredients, sorted and once each', query: `q=pasta&requiredIngredientIds=${TOMATO}&requiredIngredientIds=${ONION}`, searched: { requiredIngredientIds: [ONION, TOMATO] } },
    { case: 'repeated months, in order and once each', query: 'q=pasta&seasonMonths=12&seasonMonths=2&seasonMonths=12', searched: { seasonMonths: [2, 12] } },
    { case: 'one month, its zone and its match', query: 'q=pasta&seasonMonths=7&climateZoneCode=FR&seasonMatch=NOT_OUT_OF_SEASON', searched: { climateZoneCode: 'FR', seasonMatch: 'NOT_OUT_OF_SEASON', seasonMonths: [7] } },
  ])('should pass $case', async ({ query, searched }, { app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { ...searched, limit: 20, q: 'pasta', sort: 'RELEVANCE' }]])
  })

  it.for([
    { case: 'nothing', query: '', searched: {} },
    { case: 'filters only', query: 'diet=VEGAN&maxDifficulty=2', searched: { diet: 'VEGAN', maxDifficulty: 2 } },
  ])('should search every recipe that $case leaves', async ({ query, searched }, { app }) => {
    expect.assertions(2)

    recipeSearchService.search.mockClear()

    const response = await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(response.statusCode).toBe(200)
    expect(recipeSearchService.search.mock.calls).toStrictEqual([[PRINCIPAL, { ...searched, limit: 20, sort: 'RELEVANCE' }]])
  })

  it('should pass the maximal total duration, balanced as an interval reads it back', async ({ app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: '/recipes?maxTotalDuration=PT90M' })

    // A Temporal.Duration has no own properties: the call is compared as JSON, where it is its ISO text.
    // eslint-disable-next-line unicorn/prefer-structured-clone -- A serialization, not a copy: `structuredClone` cannot copy a Temporal.Duration.
    const calls: unknown = JSON.parse(JSON.stringify(recipeSearchService.search.mock.calls))

    expect(calls).toStrictEqual([[PRINCIPAL, { limit: 20, maxTotalDuration: 'PT1H30M', sort: 'RELEVANCE' }]])
  })

  it.for([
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
    { case: 'an empty dish type', parameter: 'dishTypeCodes', query: 'dishTypeCodes=' },
    { case: 'a difficulty of 0', parameter: 'maxDifficulty', query: 'maxDifficulty=0' },
    { case: 'a difficulty of 6', parameter: 'maxDifficulty', query: 'maxDifficulty=6' },
    { case: 'a fractional difficulty', parameter: 'maxDifficulty', query: 'maxDifficulty=2.5' },
    { case: 'a rating of 6', parameter: 'minRating', query: 'minRating=6' },
    { case: 'a duration that is not ISO 8601', parameter: 'maxTotalDuration', query: 'maxTotalDuration=45' },
    { case: 'a duration in months', parameter: 'maxTotalDuration', query: 'maxTotalDuration=P1M' },
    { case: 'a required ingredient id that is not a uuid', parameter: 'requiredIngredientIds', query: 'requiredIngredientIds=onion' },
    { case: 'a month 0', parameter: 'seasonMonths', query: 'seasonMonths=0' },
    { case: 'a month 13', parameter: 'seasonMonths', query: 'seasonMonths=13' },
    { case: 'a month name', parameter: 'seasonMonths', query: 'seasonMonths=july' },
    { case: 'an unknown season match', parameter: 'seasonMatch', query: 'seasonMonths=7&seasonMatch=ALWAYS' },
    { case: 'an empty climate zone', parameter: 'climateZoneCode', query: 'seasonMonths=7&climateZoneCode=' },
  ])('should refuse $case', async ({ parameter, query }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: `/recipes?${query}` })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter }] })
  })
})
