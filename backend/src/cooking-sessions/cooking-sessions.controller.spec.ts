import { NotFoundException } from '@nestjs/common'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { CookingSessionsController } from './cooking-sessions.controller.ts'
import { CookingSessionsService } from './cooking-sessions.service.ts'

const SESSION_ID = '019b0f7e-0000-7000-8000-0000000007a1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000007b1'
const FLOUR = '019b0f7e-0000-7000-8000-0000000007c1'
const CHANGED_AT = '2026-12-22T19:00:00.000Z'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const session = {
  id: SESSION_ID,
  recipeId: RECIPE_ID,
  abandonedAt: null,
  checkedIngredientIds: [FLOUR],
  checkedStepPositions: [1],
  finishedAt: null,
  recipeVersion: 2,
  servings: 4,
}

const cookingSessionsService = {
  abandon: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  findInProgress: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  finish: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setProgress: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(CookingSessionsController, [{ provide: CookingSessionsService, useValue: cookingSessionsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(CookingSessionsController, () => {
  describe('create (POST /me/cooking-sessions)', () => {
    it.for([
      { created: true, status: 201 },
      { created: false, status: 200 },
    ])('should answer $status with the session when created is $created', async ({ created, status }, { app }) => {
      expect.assertions(3)

      cookingSessionsService.create.mockClear().mockResolvedValueOnce({ created, session })

      const response = await app.inject({ method: 'POST', payload: { id: SESSION_ID, recipeId: RECIPE_ID, servings: 4 }, url: '/me/cooking-sessions' })

      expect(response.statusCode).toBe(status)
      expect(response.json()).toStrictEqual(session)
      expect(cookingSessionsService.create.mock.calls).toStrictEqual([[principal, { id: SESSION_ID, recipeId: RECIPE_ID, servings: 4 }]])
    })
  })

  describe('findInProgress (GET /me/recipes/:recipeId/cooking-session)', () => {
    it('should answer the session in progress', async ({ app }) => {
      expect.assertions(3)

      cookingSessionsService.findInProgress.mockClear().mockResolvedValueOnce(session)

      const response = await app.inject({ method: 'GET', url: `/me/recipes/${RECIPE_ID}/cooking-session` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(session)
      expect(cookingSessionsService.findInProgress.mock.calls).toStrictEqual([[principal, RECIPE_ID]])
    })

    it('should answer 404 when no session is in progress', async ({ app }) => {
      expect.assertions(1)

      cookingSessionsService.findInProgress.mockClear().mockRejectedValueOnce(new NotFoundException())

      const response = await app.inject({ method: 'GET', url: `/me/recipes/${RECIPE_ID}/cooking-session` })

      expect(response.statusCode).toBe(404)
    })
  })

  describe('setProgress (PUT /me/cooking-sessions/:id/progress)', () => {
    it('should answer the session as it is now', async ({ app }) => {
      expect.assertions(3)

      cookingSessionsService.setProgress.mockClear().mockResolvedValueOnce(session)

      const response = await app.inject({
        method: 'PUT',
        payload: { changedAt: CHANGED_AT, checkedIngredientIds: [FLOUR], checkedStepPositions: [1], recipeVersion: 2 },
        url: `/me/cooking-sessions/${SESSION_ID}/progress`,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(session)
      expect(cookingSessionsService.setProgress.mock.calls).toStrictEqual([[
        principal,
        SESSION_ID,
        { changedAt: Temporal.Instant.from(CHANGED_AT), checkedIngredientIds: [FLOUR], checkedStepPositions: [1], recipeVersion: 2 },
      ]])
    })

    it.for([
      { case: 'an ingredient twice', checks: { checkedIngredientIds: [FLOUR, FLOUR], checkedStepPositions: [] }, pointer: '/checkedIngredientIds/1' },
      { case: 'a step twice', checks: { checkedIngredientIds: [], checkedStepPositions: [2, 2] }, pointer: '/checkedStepPositions/1' },
      { case: 'a step position below 1', checks: { checkedIngredientIds: [], checkedStepPositions: [0] }, pointer: '/checkedStepPositions/0' },
    ])('should refuse $case', async ({ checks, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'PUT',
        payload: { changedAt: CHANGED_AT, recipeVersion: 2, ...checks },
        url: `/me/cooking-sessions/${SESSION_ID}/progress`,
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer }] })
    })
  })

  describe('finish (PUT /me/cooking-sessions/:id/finished)', () => {
    it('should answer the session as it is now', async ({ app }) => {
      expect.assertions(3)

      const finished = { ...session, finishedAt: CHANGED_AT }

      cookingSessionsService.finish.mockClear().mockResolvedValueOnce(finished)

      const response = await app.inject({ method: 'PUT', payload: { changedAt: CHANGED_AT }, url: `/me/cooking-sessions/${SESSION_ID}/finished` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(finished)
      expect(cookingSessionsService.finish.mock.calls).toStrictEqual([[principal, SESSION_ID, Temporal.Instant.from(CHANGED_AT)]])
    })
  })

  describe('abandon (DELETE /me/cooking-sessions/:id)', () => {
    it('should answer 204', async ({ app }) => {
      expect.assertions(2)

      cookingSessionsService.abandon.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/me/cooking-sessions/${SESSION_ID}` })

      expect(response.statusCode).toBe(204)
      expect(cookingSessionsService.abandon.mock.calls).toStrictEqual([[principal, SESSION_ID]])
    })
  })
})
