import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { CategoriesController } from './categories.controller.ts'
import { CategoriesService } from './categories.service.ts'

const category = { id: '019b0f7e-0000-7000-8000-00000000000a', kind: 'DISH_TYPE', label: 'Dessert' }
const categoriesService = {
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>().mockResolvedValue({ items: [{ ...category, imageUrl: null }], nextCursor: null }),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(CategoriesController, [{ provide: CategoriesService, useValue: categoriesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /categories', () => {
  it('should list the categories with the pagination read from the query, and only the fields of CategoryPage', async ({ app }) => {
    expect.assertions(3)

    categoriesService.list.mockClear()

    const response = await app.inject({ method: 'GET', url: '/categories?limit=5' })

    expect(response.statusCode).toBe(200)
    expect(categoriesService.list.mock.calls).toStrictEqual([[{ limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [category], nextCursor: null })
  })
})
