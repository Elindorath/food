import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { IngredientsController } from './ingredients.controller.ts'
import { IngredientsService } from './ingredients.service.ts'

const ingredient = { id: '019b0f7e-0000-7000-8000-00000000000a', name: 'Salt', defaultAisleCode: 'spices', defaultUnitCode: 'g', unitCodes: ['g', 'pinch'] }
const OTHER_ID = '019b0f7e-0000-7000-8000-00000000000b'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }
const creation = { id: ingredient.id, name: 'Salt', defaultAisleCode: 'spices', defaultUnitCode: 'g', measures: ['MASS', 'COUNT'] }
const ingredientsService = {
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  search: vi.fn<(...parameters: unknown[]) => Promise<unknown>>().mockResolvedValue({ items: [{ ...ingredient, isPrefix: true }], nextCursor: null }),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(IngredientsController, [{ provide: IngredientsService, useValue: ingredientsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(IngredientsController, () => {
  describe('GET /ingredients', () => {
    it('should search the trimmed text with the pagination, and answer only the fields of IngredientPage', async ({ app }) => {
      expect.assertions(3)

      ingredientsService.search.mockClear()

      const response = await app.inject({ method: 'GET', url: '/ingredients?q=%20salt%20&limit=5' })

      expect(response.statusCode).toBe(200)
      expect(ingredientsService.search.mock.calls).toStrictEqual([[{ limit: 5, q: 'salt' }]])
      expect(response.json()).toStrictEqual({ items: [ingredient], nextCursor: null })
    })

    it('should refuse a text of more than 100 characters', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'GET', url: `/ingredients?q=${'a'.repeat(101)}` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'q' }] })
    })

    it.for([
      { case: 'once', ids: [ingredient.id], query: `ids=${ingredient.id}` },
      { case: 'repeated', ids: [ingredient.id, OTHER_ID], query: `ids=${ingredient.id}&ids=${OTHER_ID}` },
    ])('should read ids sent $case as a list', async ({ ids, query }, { app }) => {
      expect.assertions(2)

      ingredientsService.search.mockClear()

      const response = await app.inject({ method: 'GET', url: `/ingredients?${query}` })

      expect(response.statusCode).toBe(200)
      expect(ingredientsService.search.mock.calls).toStrictEqual([[{ ids, limit: 20 }]])
    })

    it.for([
      { case: 'an empty id', query: 'ids=' },
      { case: 'an id that is not a UUID', query: 'ids=salt' },
      {
        case: 'more than 100 ids',
        query: Array.from({ length: 101 }, () => {
          return `ids=${ingredient.id}`
        }).join('&'),
      },
    ])('should refuse $case', async ({ query }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'GET', url: `/ingredients?${query}` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'ids' }] })
    })
  })

  describe('POST /ingredients', () => {
    it.for([
      { created: true, status: 201 },
      { created: false, status: 200 },
    ])('should answer $status with the ingredient when created is $created', async ({ created, status }, { app }) => {
      expect.assertions(3)

      ingredientsService.create.mockClear().mockResolvedValueOnce({ created, ingredient: { ...ingredient, createdByUserId: DEVELOPMENT_USER_ID } })

      const response = await app.inject({ method: 'POST', payload: { ...creation, name: ' Salt ' }, url: '/ingredients' })

      expect(response.statusCode).toBe(status)
      expect(response.json()).toStrictEqual(ingredient)
      expect(ingredientsService.create.mock.calls).toStrictEqual([[principal, creation]])
    })

    it.for([
      { case: 'an empty name', payload: { ...creation, name: '  ' }, pointer: '/name' },
      { case: 'no measure', payload: { ...creation, measures: [] }, pointer: '/measures/0' },
      { case: 'a measure twice', payload: { ...creation, measures: ['MASS', 'MASS'] }, pointer: '/measures' },
      { case: 'an unknown measure', payload: { ...creation, measures: ['LENGTH'] }, pointer: '/measures/0' },
      { case: 'an id that is not a UUIDv7', payload: { ...creation, id: '019b0f7e-0000-4000-8000-00000000000a' }, pointer: '/id' },
    ])('should refuse $case', async ({ payload, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'POST', payload, url: '/ingredients' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ pointer }] })
    })
  })
})
