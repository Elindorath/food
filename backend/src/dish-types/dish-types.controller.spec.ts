import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { DishTypesController } from './dish-types.controller.ts'
import { DishTypesService } from './dish-types.service.ts'

const dishType = { code: 'DESSERT', imageUrl: null, label: 'Dessert', rank: 30 }
const calls: unknown[][] = []
const dishTypesService = {
  list: (...parameters: unknown[]) => {
    calls.push(parameters)

    return { items: [{ ...dishType, retiredAt: null }], nextCursor: null }
  },
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(DishTypesController, [{ provide: DishTypesService, useValue: dishTypesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /dish-types', () => {
  it('should list the dish types with the pagination read from the query, and only the fields of DishTypePage', async ({ app }) => {
    expect.assertions(3)

    calls.length = 0

    const response = await app.inject({ method: 'GET', url: '/dish-types?cursor=abc&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(calls).toStrictEqual([[{ cursor: 'abc', limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [dishType], nextCursor: null })
  })
})
