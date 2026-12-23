import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { MealPlanController } from './meal-plan.controller.ts'
import { MealPlanService } from './meal-plan.service.ts'

const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000e1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const FUTURE_ID = '0b9b0f7e-0000-7000-8000-0000000000e1'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const entry = {
  id: MEAL_ID,
  date: '2026-12-21',
  recipe: {
    id: RECIPE_ID,
    cookDuration: 'PT0S',
    difficulty: 2,
    dishTypeCode: 'MAIN',
    photoUrl: null,
    prepDuration: 'PT20M',
    ratingAverage: null,
    ratingCount: 0,
    title: 'Tart',
  },
  recipeArchived: false,
  servings: 2,
  slot: 'DINNER',
}

const mealPlanService = {
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  delete: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  update: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(MealPlanController, [{ provide: MealPlanService, useValue: mealPlanService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(MealPlanController, () => {
  describe('create (POST /me/meal-plan-entries)', () => {
    it.for([
      { created: true, status: 201 },
      { created: false, status: 200 },
    ])('should answer $status with only the fields of MealPlanEntry when created is $created', async ({ created, status }, { app }) => {
      expect.assertions(3)

      mealPlanService.create.mockClear().mockResolvedValueOnce({ created, entry: { ...entry, userId: DEVELOPMENT_USER_ID } })

      const response = await app.inject({
        method: 'POST',
        payload: { id: MEAL_ID, recipeId: RECIPE_ID, date: '2026-12-21', servings: 2, slot: 'DINNER' },
        url: '/me/meal-plan-entries',
      })

      expect(response.statusCode).toBe(status)
      expect(response.json()).toStrictEqual(entry)
      expect(mealPlanService.create.mock.calls).toStrictEqual([[
        principal,
        { id: MEAL_ID, recipeId: RECIPE_ID, date: Temporal.PlainDate.from('2026-12-21'), servings: 2, slot: 'DINNER' },
      ]])
    })

    it('should refuse an id from the future and an unknown slot', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'POST',
        payload: { id: FUTURE_ID, recipeId: RECIPE_ID, date: '2026-12-21', servings: 2, slot: 'BRUNCH' },
        url: '/me/meal-plan-entries',
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer: '/id' }, { pointer: '/slot' }] })
    })
  })

  describe('update (PATCH /me/meal-plan-entries/:id)', () => {
    it('should pass the change and its time, and answer the meal', async ({ app }) => {
      expect.assertions(3)

      mealPlanService.update.mockClear().mockResolvedValueOnce(entry)

      const response = await app.inject({
        method: 'PATCH',
        payload: { changedAt: '2026-12-21T10:00:00.000Z', date: '2026-12-22', slot: 'LUNCH' },
        url: `/me/meal-plan-entries/${MEAL_ID}`,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual(entry)
      expect(mealPlanService.update.mock.calls).toStrictEqual([[
        principal,
        MEAL_ID,
        { changedAt: Temporal.Instant.from('2026-12-21T10:00:00.000Z'), date: Temporal.PlainDate.from('2026-12-22'), slot: 'LUNCH' },
      ]])
    })

    it.for([
      { case: 'a date without its slot', errors: [{ detail: 'Date and slot are sent together', pointer: '/slot' }], payload: { date: '2026-12-22' } },
      { case: 'nothing to change', errors: [{ detail: 'Nothing to change', pointer: '' }], payload: {} },
    ])('should refuse $case', async ({ errors, payload }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({
        method: 'PATCH',
        payload: { changedAt: '2026-12-21T10:00:00.000Z', ...payload },
        url: `/me/meal-plan-entries/${MEAL_ID}`,
      })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors })
    })
  })

  describe('delete (DELETE /me/meal-plan-entries/:id)', () => {
    it('should answer 204', async ({ app }) => {
      expect.assertions(2)

      mealPlanService.delete.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/me/meal-plan-entries/${MEAL_ID}` })

      expect(response.statusCode).toBe(204)
      expect(mealPlanService.delete.mock.calls).toStrictEqual([[principal, MEAL_ID]])
    })
  })

  describe('list (GET /me/meal-plan-entries)', () => {
    it('should list the meals of the range read from the query', async ({ app }) => {
      expect.assertions(3)

      mealPlanService.list.mockClear().mockResolvedValueOnce({ items: [entry], nextCursor: null })

      const response = await app.inject({ method: 'GET', url: `/me/meal-plan-entries?from=2026-12-21&to=2026-12-27&recipeId=${RECIPE_ID}` })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual({ items: [entry], nextCursor: null })
      expect(mealPlanService.list.mock.calls).toStrictEqual([[
        principal,
        { recipeId: RECIPE_ID, from: Temporal.PlainDate.from('2026-12-21'), limit: 20, to: Temporal.PlainDate.from('2026-12-27') },
      ]])
    })

    it.for([
      { case: 'ending before it starts', to: '2026-12-20' },
      { case: 'longer than 31 days', to: '2027-01-21' },
    ])('should refuse a range $case', async ({ to }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'GET', url: `/me/meal-plan-entries?from=2026-12-21&to=${to}` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ parameter: 'to' }] })
    })
  })
})
