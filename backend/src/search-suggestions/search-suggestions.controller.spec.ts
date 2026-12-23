import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { SearchSuggestionsController } from './search-suggestions.controller.ts'
import { SearchSuggestionsService } from './search-suggestions.service.ts'

const SUGGESTIONS = {
  ingredients: [{ id: '019b0f7e-0000-7000-8000-0000000c0091', name: 'Tomato' }],
  recipes: [{ id: '019b0f7e-0000-7000-8000-0000000b0091', title: 'Tomato soup' }],
}

const searchSuggestionsService = { suggest: vi.fn<(...parameters: unknown[]) => Promise<unknown>>() }

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(SearchSuggestionsController, [{ provide: SearchSuggestionsService, useValue: searchSuggestionsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(SearchSuggestionsController, () => {
  it('should pass the trimmed text, and answer the suggestions', async ({ app }) => {
    expect.assertions(3)

    searchSuggestionsService.suggest.mockClear().mockResolvedValueOnce(SUGGESTIONS)

    const response = await app.inject({ method: 'GET', query: { q: ' tom ' }, url: '/search-suggestions' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual(SUGGESTIONS)
    expect(searchSuggestionsService.suggest.mock.calls).toStrictEqual([['tom']])
  })

  it.for([
    { name: 'without text', query: {} },
    { name: 'with spaces only', query: { q: '  ' } },
    { name: 'with 101 characters', query: { q: 'a'.repeat(101) } },
  ])('should refuse a request $name', async ({ query }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', query, url: '/search-suggestions' })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ errors: [{ parameter: 'q' }] })
  })
})
