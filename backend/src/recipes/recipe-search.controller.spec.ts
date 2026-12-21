import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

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
const recipeSearchService = {
  search: vi.fn<(...parameters: unknown[]) => Promise<unknown>>().mockResolvedValue({ items: [{ ...summary, score: 1 }], nextCursor: null, total: 1 }),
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
    expect(recipeSearchService.search.mock.calls).toStrictEqual([[{ limit: 5, q: 'spaghetti', sort: 'RELEVANCE' }]])
    expect(response.json()).toStrictEqual({ items: [summary], nextCursor: null, total: 1 })
  })

  it('should pass the sort', async ({ app }) => {
    expect.assertions(1)

    recipeSearchService.search.mockClear()

    await app.inject({ method: 'GET', url: '/recipes?q=spaghetti&sort=RATING' })

    expect(recipeSearchService.search.mock.calls).toStrictEqual([[{ limit: 20, q: 'spaghetti', sort: 'RATING' }]])
  })

  it.for([
    { case: 'without text', parameter: 'q', query: '' },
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
