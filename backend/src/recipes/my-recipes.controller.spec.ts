import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { MyRecipesController } from './my-recipes.controller.ts'
import { MyRecipesService } from './my-recipes.service.ts'

const summary = {
  id: '019b0f7e-0000-7000-8000-00000000000a',
  cookDuration: 'PT1H',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: null,
  prepDuration: 'PT30M',
  ratingAverage: null,
  ratingCount: 0,
  title: 'Tart',
}
const myRecipesService = {
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>().mockResolvedValue({ items: [{ ...summary, createdByUserId: DEVELOPMENT_USER_ID }], nextCursor: null }),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(MyRecipesController, [{ provide: MyRecipesService, useValue: myRecipesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /me/recipes', () => {
  it('should list the recipes of the principal with the pagination read from the query', async ({ app }) => {
    expect.assertions(2)

    myRecipesService.list.mockClear()

    const response = await app.inject({ method: 'GET', url: '/me/recipes?cursor=abc&limit=500' })

    expect(response.statusCode).toBe(200)
    expect(myRecipesService.list.mock.calls).toStrictEqual([[{ sessionId: 'development', userId: DEVELOPMENT_USER_ID }, { cursor: 'abc', limit: 100 }]])
  })

  it('should answer only the fields of RecipeSummaryPage', async ({ app }) => {
    expect.assertions(1)

    const response = await app.inject({ method: 'GET', url: '/me/recipes' })

    expect(response.json()).toStrictEqual({ items: [summary], nextCursor: null })
  })

  it('should refuse a limit of 0', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/me/recipes?limit=0' })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'limit' }] })
  })
})
