import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { StaplesController } from './staples.controller.ts'
import { StaplesService } from './staples.service.ts'

const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000005b1'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const staplesService = {
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setStaple: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(StaplesController, [{ provide: StaplesService, useValue: staplesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(StaplesController, () => {
  describe('list (GET /me/staples)', () => {
    it('should list the staples with the pagination read from the query', async ({ app }) => {
      expect.assertions(3)

      staplesService.list.mockClear().mockResolvedValueOnce({ items: [{ ingredientId: INGREDIENT_ID, name: 'Salt' }], nextCursor: null })

      const response = await app.inject({ method: 'GET', url: '/me/staples?limit=5' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual({ items: [{ ingredientId: INGREDIENT_ID, name: 'Salt' }], nextCursor: null })
      expect(staplesService.list.mock.calls).toStrictEqual([[principal, { limit: 5 }]])
    })
  })

  describe('setStaple (PUT /me/ingredient-preferences/:ingredientId/staple)', () => {
    it('should pass the change and its time, and answer 204', async ({ app }) => {
      expect.assertions(2)

      staplesService.setStaple.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({
        method: 'PUT',
        payload: { changedAt: '2026-12-21T10:00:00.000Z', staple: true },
        url: `/me/ingredient-preferences/${INGREDIENT_ID}/staple`,
      })

      expect(response.statusCode).toBe(204)
      expect(staplesService.setStaple.mock.calls).toStrictEqual([[principal, INGREDIENT_ID, { changedAt: Temporal.Instant.from('2026-12-21T10:00:00.000Z'), staple: true }]])
    })

    it('should refuse a write without its time', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'PUT', payload: { staple: true }, url: `/me/ingredient-preferences/${INGREDIENT_ID}/staple` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer: '/changedAt' }] })
    })
  })
})
