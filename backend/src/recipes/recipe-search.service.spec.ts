import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it, vi } from 'vitest'

import { decodeCursor, encodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'

import { RecipeSearchRepository } from './recipe-search.repository.ts'
import { RecipeSearchService } from './recipe-search.service.ts'

import type { SeasonCriteria } from './recipe-ingredient-conditions.ts'
import type { RecipeSearchQuery } from './recipe-search-schema.ts'

const ID = '019b0f7e-0000-7000-8000-00000000000a'
const ONION = '019b0f7e-0000-7000-8000-0000000c0001'
const PRINCIPAL = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000a0001' }
const PASTA = JSON.stringify({ q: 'pasta' })
const row = {
  id: ID,
  photoId: null,
  averageRating: new Decimal('4.5'),
  cookDuration: Temporal.Duration.from({ minutes: 10 }),
  difficulty: 2,
  dishTypeCode: 'MAIN',
  matched: 1,
  missing: 3,
  prepDuration: Temporal.Duration.from({ minutes: 15 }),
  ratingCount: 2,
  score: 0.8333333,
  title: 'Spaghetti',
  totalDuration: Temporal.Duration.from({ minutes: 25 }),
}

const createService = async () => {
  // One row more than a page of one: a next page exists.
  const search = vi.fn<RecipeSearchRepository['search']>().mockResolvedValue([row, row])
  const count = vi.fn<RecipeSearchRepository['count']>().mockResolvedValue(7)
  const { keys, pageCursors } = createPageCursors()

  const service = await compileService(RecipeSearchService, [
    { provide: RecipeSearchRepository, useValue: { count, search } },
    { provide: PageCursors, useValue: pageCursors },
  ])

  return { count, keys, search, service }
}

describe(RecipeSearchService, () => {
  const summary = { id: ID, cookDuration: 'PT10M', difficulty: 2, dishTypeCode: 'MAIN', photoUrl: null, prepDuration: 'PT15M', ratingAverage: 4.5, ratingCount: 2, title: 'Spaghetti' }

  it('should answer the summaries and the total of the text, without missing ingredients', async () => {
    expect.assertions(3)

    const { count, service } = await createService()
    const { items, total } = await service.search(PRINCIPAL, { limit: 1, q: 'pasta', sort: 'RELEVANCE' })

    expect(items).toStrictEqual([{ ...summary, missingIngredientCount: null }])
    expect(total).toBe(7)
    expect(count.mock.calls).toStrictEqual([[{ userId: PRINCIPAL.userId, maxDietRank: undefined, season: undefined, text: 'pasta' }]])
  })

  it('should answer the missing ingredients of each recipe when searching by ingredients', async () => {
    expect.assertions(2)

    const { search, service } = await createService()
    const { items } = await service.search(PRINCIPAL, { ingredientIds: [ONION], limit: 1, sort: 'RELEVANCE' })

    expect(items).toStrictEqual([{ ...summary, missingIngredientCount: 3 }])
    expect(search.mock.calls[0]?.[0]).toStrictEqual({ userId: PRINCIPAL.userId, ingredientIds: [ONION], maxDietRank: undefined, season: undefined, sort: 'RELEVANCE', text: undefined })
  })

  it.for([
    { position: { id: ID, matched: 1, missing: 3, score: 0.8333333, search: PASTA, sort: 'RELEVANCE', title: 'Spaghetti' }, sort: 'RELEVANCE' },
    { position: { id: ID, search: PASTA, sort: 'DURATION', totalDuration: 'PT25M' }, sort: 'DURATION' },
    { position: { id: ID, averageRating: '4.5', search: PASTA, sort: 'RATING' }, sort: 'RATING' },
  ] as const)('should resume after the last recipe sorted by $sort', async ({ position, sort }) => {
    expect.assertions(2)

    const { keys, search, service } = await createService()
    const page = await service.search(PRINCIPAL, { limit: 1, q: 'pasta', sort })

    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual(position)

    await service.search(PRINCIPAL, { cursor: page.nextCursor ?? '', limit: 1, q: 'pasta', sort })

    expect(search.mock.calls[1]?.[0]).toStrictEqual({ userId: PRINCIPAL.userId, maxDietRank: undefined, season: undefined, sort, text: 'pasta' })
  })

  it('should read back the position of the cursor as the repository compares it', async () => {
    expect.assertions(1)

    const { keys, search, service } = await createService()
    const cursor = encodeCursor({ id: ID, averageRating: '4.5', search: PASTA, sort: 'RATING' }, [keys[0] ?? new Uint8Array()])

    await service.search(PRINCIPAL, { cursor, limit: 1, q: 'pasta', sort: 'RATING' })

    expect(search.mock.calls[0]?.[1]).toStrictEqual({ after: { id: ID, averageRating: new Decimal('4.5'), search: PASTA, sort: 'RATING' }, limit: 2 })
  })

  it('should resume the search by ingredients after the last recipe', async () => {
    expect.assertions(1)

    const { search, service } = await createService()
    const page = await service.search(PRINCIPAL, { ingredientIds: [ONION], limit: 1, sort: 'RELEVANCE' })

    await service.search(PRINCIPAL, { cursor: page.nextCursor ?? '', ingredientIds: [ONION], limit: 1, sort: 'RELEVANCE' })

    expect(search.mock.calls[1]?.[1]).toStrictEqual({ after: { id: ID, matched: 1, missing: 3, score: 0.8333333, search: JSON.stringify({ ingredientIds: [ONION] }), sort: 'RELEVANCE', title: 'Spaghetti' }, limit: 2 })
  })

  it.for<{ case: string; query: Partial<RecipeSearchQuery>; }>([
    { case: 'another text', query: { q: 'pastas' } },
    { case: 'another sort', query: { sort: 'DURATION' } },
    { case: 'other ingredients', query: { ingredientIds: [ONION] } },
    { case: 'another diet', query: { diet: 'VEGAN' } },
    { case: 'other allergens', query: { excludedAllergens: ['GLUTEN', 'LACTOSE'] } },
    { case: 'no excluded ingredient', query: { excludedIngredientIds: undefined } },
    { case: 'a dish type', query: { dishTypeCodes: ['MAIN'] } },
    { case: 'a maximal duration', query: { maxTotalDuration: Temporal.Duration.from({ minutes: 45 }) } },
    { case: 'a maximal difficulty', query: { maxDifficulty: 3 } },
    { case: 'a minimal rating', query: { minRating: 4 } },
    { case: 'required ingredients', query: { requiredIngredientIds: [ONION] } },
    { case: 'months', query: { seasonMonths: [12] } },
  ])('should refuse the cursor of $case', async ({ query }) => {
    expect.assertions(1)

    const { keys, service } = await createService()
    const searched = { diet: 'VEGETARIAN', excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], q: 'pasta' } as const
    const position = { id: ID, matched: 0, missing: 0, score: 0.5, search: JSON.stringify(searched), sort: 'RELEVANCE', title: 'Spaghetti' }
    const cursor = encodeCursor(position, [keys[0] ?? new Uint8Array()])

    await expect(service.search(PRINCIPAL, { ...searched, cursor, excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], limit: 1, sort: 'RELEVANCE', ...query })).rejects.toBeInstanceOf(ProblemException)
  })

  it('should pass the filters to the repository, and search without text nor ingredients', async () => {
    expect.assertions(1)

    const { count, service } = await createService()
    const maxTotalDuration = Temporal.Duration.from({ minutes: 45 })

    await service.search(PRINCIPAL, { dishTypeCodes: ['MAIN'], limit: 1, maxDifficulty: 3, maxTotalDuration, minRating: 4, requiredIngredientIds: [ONION], sort: 'RELEVANCE' })

    expect(count.mock.calls).toStrictEqual([[{ userId: PRINCIPAL.userId, dishTypeCodes: ['MAIN'], maxDietRank: undefined, maxDifficulty: 3, maxTotalDuration, minRating: 4, requiredIngredientIds: [ONION], season: undefined, text: undefined }]])
  })

  it.for<{ case: string; query: Partial<RecipeSearchQuery>; season: SeasonCriteria | undefined; }>([
    { case: 'the months in France, without the recipes that have no season, by default', query: { seasonMonths: [12] }, season: { months: [12], shouldKeepUnseasonal: false, zoneCode: 'FR' } },
    { case: 'the recipes that have no season too', query: { seasonMatch: 'NOT_OUT_OF_SEASON', seasonMonths: [6, 7] }, season: { months: [6, 7], shouldKeepUnseasonal: true, zoneCode: 'FR' } },
    { case: 'the months of another zone', query: { climateZoneCode: 'RE', seasonMonths: [1] }, season: { months: [1], shouldKeepUnseasonal: false, zoneCode: 'RE' } },
    { case: 'no season without months', query: { climateZoneCode: 'FR', seasonMatch: 'IN_SEASON' }, season: undefined },
  ])('should search $case', async ({ query, season }) => {
    expect.assertions(1)

    const { count, service } = await createService()

    await service.search(PRINCIPAL, { limit: 1, sort: 'RELEVANCE', ...query })

    expect(count.mock.calls).toStrictEqual([[{ userId: PRINCIPAL.userId, maxDietRank: undefined, season, text: undefined }]])
  })

  it.for([
    { diet: 'VEGAN', maxDietRank: 0 },
    { diet: 'VEGETARIAN', maxDietRank: 1 },
    { diet: 'PESCATARIAN', maxDietRank: 2 },
  ] as const)('should keep the recipes whose ingredients have at most the diet rank of $diet', async ({ diet, maxDietRank }) => {
    expect.assertions(1)

    const { count, service } = await createService()

    await service.search(PRINCIPAL, { diet, excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], limit: 1, q: 'pasta', sort: 'RELEVANCE' })

    expect(count.mock.calls).toStrictEqual([[{ userId: PRINCIPAL.userId, excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], maxDietRank, season: undefined, text: 'pasta' }]])
  })

  it('should resume the search with the same preferences', async () => {
    expect.assertions(1)

    const { search, service } = await createService()
    const query = { diet: 'VEGAN', excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], limit: 1, q: 'pasta', sort: 'RELEVANCE' } as const
    const page = await service.search(PRINCIPAL, { ...query, excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION] })

    await service.search(PRINCIPAL, { ...query, cursor: page.nextCursor ?? '', excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION] })

    const searchKey = JSON.stringify({ diet: 'VEGAN', excludedAllergens: ['GLUTEN'], excludedIngredientIds: [ONION], q: 'pasta' })

    expect(search.mock.calls[1]?.[1]).toStrictEqual({ after: { id: ID, matched: 1, missing: 3, score: 0.8333333, search: searchKey, sort: 'RELEVANCE', title: 'Spaghetti' }, limit: 2 })
  })
})
