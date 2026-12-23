import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { StockConsumptionController } from './stock-consumption.controller.ts'
import { StockConsumptionService } from './stock-consumption.service.ts'

const CONSUMPTION_ID = '019b0f7e-0000-7000-8000-0000000006a1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000006b1'
const FLOUR = '019b0f7e-0000-7000-8000-0000000006c1'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const consumption = { id: CONSUMPTION_ID, recipeId: RECIPE_ID, occurredAt: '2026-12-22T19:00:00.000Z' }

const recipeStock = {
  items: [{ ingredientId: FLOUR, name: 'Flour', inShoppingList: false, inStock: 600, isStaple: false, missing: 0, needed: 375, take: 375, unitCode: 'g' }],
}

const stockConsumptionService = {
  cancel: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  recipeStock: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(StockConsumptionController, [{ provide: StockConsumptionService, useValue: stockConsumptionService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(StockConsumptionController, () => {
  describe('create (POST /me/stock-consumptions)', () => {
    it.for([
      { created: true, status: 201 },
      { created: false, status: 200 },
    ])('should answer $status with the consumption when created is $created', async ({ created, status }, { app }) => {
      expect.assertions(3)

      stockConsumptionService.create.mockClear().mockResolvedValueOnce({ consumption: { ...consumption, userId: DEVELOPMENT_USER_ID }, created })

      const response = await app.inject({
        method: 'POST',
        payload: { id: CONSUMPTION_ID, recipeId: RECIPE_ID, items: [{ ingredientId: FLOUR, quantity: 375, unitCode: 'g' }], occurredAt: '2026-12-22T19:00:00.000Z' },
        url: '/me/stock-consumptions',
      })

      expect(response.statusCode).toBe(status)
      expect(response.json()).toStrictEqual(consumption)
      expect(stockConsumptionService.create.mock.calls).toStrictEqual([[
        principal,
        {
          id: CONSUMPTION_ID,
          recipeId: RECIPE_ID,
          items: [{ ingredientId: FLOUR, quantity: new Decimal(375), unitCode: 'g' }],
          occurredAt: Temporal.Instant.from('2026-12-22T19:00:00.000Z'),
        },
      ]])
    })

    it.for([
      { case: 'no ingredient', errors: [{ pointer: '/items' }], items: [] },
      {
        case: 'an ingredient twice',
        errors: [{ detail: 'An ingredient appears once', pointer: '/items/1/ingredientId' }],
        items: [{ ingredientId: FLOUR, quantity: 1, unitCode: 'g' }, { ingredientId: FLOUR, quantity: 2, unitCode: 'g' }],
      },
    ])('should refuse $case', async ({ errors, items }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'POST',
        payload: { recipeId: RECIPE_ID, items, occurredAt: '2026-12-22T19:00:00.000Z' },
        url: '/me/stock-consumptions',
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors })
    })
  })

  describe('cancel (DELETE /me/stock-consumptions/:id)', () => {
    it('should answer 204', async ({ app }) => {
      expect.assertions(2)

      stockConsumptionService.cancel.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/me/stock-consumptions/${CONSUMPTION_ID}` })

      expect(response.statusCode).toBe(204)
      expect(stockConsumptionService.cancel.mock.calls).toStrictEqual([[principal, CONSUMPTION_ID]])
    })
  })

  describe('recipeStock (GET /me/recipe-stock/:recipeId)', () => {
    it('should answer what the stock holds for the servings read from the query', async ({ app }) => {
      expect.assertions(3)

      stockConsumptionService.recipeStock.mockClear().mockResolvedValueOnce(recipeStock)

      const response = await app.inject({ method: 'GET', url: `/me/recipe-stock/${RECIPE_ID}?servings=6` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(recipeStock)
      expect(stockConsumptionService.recipeStock.mock.calls).toStrictEqual([[principal, RECIPE_ID, 6]])
    })

    it('should refuse servings below 1', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'GET', url: `/me/recipe-stock/${RECIPE_ID}?servings=0` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ parameter: 'servings' }] })
    })
  })
})
