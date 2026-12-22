import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { StockController } from './stock.controller.ts'
import { StockService } from './stock.service.ts'

const ITEM_ID = '019b0f7e-0000-7000-8000-0000000005a1'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000005b1'
const FUTURE_ID = '0b9b0f7e-0000-7000-8000-0000000005a1'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const item = {
  id: ITEM_ID,
  ingredientId: INGREDIENT_ID,
  name: 'Butter',
  bestBefore: '2026-12-24',
  locationCode: 'fridge',
  quantity: 125,
  unitCode: 'g',
}

const stockService = {
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  delete: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  update: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(StockController, [{ provide: StockService, useValue: stockService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(StockController, () => {
  describe('create (POST /me/stock-items)', () => {
    it.for([
      { created: true, status: 201 },
      { created: false, status: 200 },
    ])('should answer $status with only the fields of StockItem when created is $created', async ({ created, status }, { app }) => {
      expect.assertions(3)

      stockService.create.mockClear().mockResolvedValueOnce({ created, item: { ...item, userId: DEVELOPMENT_USER_ID } })

      const response = await app.inject({
        method: 'POST',
        payload: { id: ITEM_ID, ingredientId: INGREDIENT_ID, bestBefore: '2026-12-24', locationCode: 'fridge', quantity: 125, unitCode: 'g' },
        url: '/me/stock-items',
      })

      expect(response.statusCode).toBe(status)
      expect(response.json()).toStrictEqual(item)
      expect(stockService.create.mock.calls).toStrictEqual([[
        principal,
        {
          id: ITEM_ID,
          ingredientId: INGREDIENT_ID,
          bestBefore: Temporal.PlainDate.from('2026-12-24'),
          locationCode: 'fridge',
          quantity: new Decimal(125),
          unitCode: 'g',
        },
      ]])
    })

    it('should refuse an id from the future and a quantity without unit', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'POST',
        payload: { id: FUTURE_ID, ingredientId: INGREDIENT_ID, bestBefore: null, locationCode: 'fridge', quantity: 125, unitCode: null },
        url: '/me/stock-items',
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer: '/id' }, { detail: 'Quantity and unit are both null or both set', pointer: '/unitCode' }] })
    })
  })

  describe('update (PATCH /me/stock-items/:id)', () => {
    it('should pass the change and its time, and answer the batch', async ({ app }) => {
      expect.assertions(3)

      stockService.update.mockClear().mockResolvedValueOnce(item)

      const response = await app.inject({
        method: 'PATCH',
        payload: { changedAt: '2026-12-21T10:00:00.000Z', quantity: null, unitCode: null },
        url: `/me/stock-items/${ITEM_ID}`,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(item)
      expect(stockService.update.mock.calls).toStrictEqual([[
        principal,
        ITEM_ID,
        { changedAt: Temporal.Instant.from('2026-12-21T10:00:00.000Z'), quantity: null, unitCode: null },
      ]])
    })

    it.for([
      { case: 'a quantity without its unit', errors: [{ detail: 'Quantity and unit are sent together', pointer: '/unitCode' }], payload: { quantity: 2 } },
      { case: 'nothing to change', errors: [{ detail: 'Nothing to change', pointer: '' }], payload: {} },
    ])('should refuse $case', async ({ errors, payload }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'PATCH',
        payload: { changedAt: '2026-12-21T10:00:00.000Z', ...payload },
        url: `/me/stock-items/${ITEM_ID}`,
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors })
    })
  })

  describe('delete (DELETE /me/stock-items/:id)', () => {
    it('should answer 204', async ({ app }) => {
      expect.assertions(2)

      stockService.delete.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/me/stock-items/${ITEM_ID}` })

      expect(response.statusCode).toBe(204)
      expect(stockService.delete.mock.calls).toStrictEqual([[principal, ITEM_ID]])
    })
  })

  describe('list (GET /me/stock-items)', () => {
    it('should list the stock with the pagination read from the query', async ({ app }) => {
      expect.assertions(3)

      stockService.list.mockClear().mockResolvedValueOnce({ items: [item], nextCursor: null })

      const response = await app.inject({ method: 'GET', url: '/me/stock-items?limit=5' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual({ items: [item], nextCursor: null })
      expect(stockService.list.mock.calls).toStrictEqual([[principal, { limit: 5 }]])
    })
  })
})
