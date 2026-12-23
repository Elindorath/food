import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { ShoppingListController } from './shopping-list.controller.ts'
import { ShoppingListService } from './shopping-list.service.ts'

const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000f1'
const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000e1'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000a1'
const STOCK_ITEM_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const CHANGED_AT = '2026-12-21T10:00:00.000Z'
const principal = { sessionId: 'development', userId: DEVELOPMENT_USER_ID }

const item = {
  ingredientId: INGREDIENT_ID,
  name: 'Flour',
  added: null,
  aisleCode: 'grocery',
  needs: [],
  quantity: 250,
  recipeNeeds: [{ recipeId: RECIPE_ID, quantity: 250, recipeTitle: 'Cookies', unitCode: 'g' }],
  status: 'TO_BUY',
  unitCode: 'g',
}

const shoppingListService = {
  list: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  putAway: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setAdded: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setChecked: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setRecipeNeeds: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  setRemoved: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(ShoppingListController, [{ provide: ShoppingListService, useValue: shoppingListService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(ShoppingListController, () => {
  describe('list (GET /me/shopping-list)', () => {
    it('should list the items of the period read from the query, with only the fields of ShoppingListItem', async ({ app }) => {
      expect.assertions(3)

      const stocked = [{ ingredientId: INGREDIENT_ID, name: 'Salt', aisleCode: 'spices' }]

      shoppingListService.list.mockClear().mockResolvedValueOnce({ items: [{ ...item, aisleRank: 60 }], stocked })

      const response = await app.inject({ method: 'GET', url: '/me/shopping-list?from=2026-12-21&to=2026-12-27' })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toStrictEqual({ items: [item], stocked })
      expect(shoppingListService.list.mock.calls).toStrictEqual([[
        principal,
        { from: Temporal.PlainDate.from('2026-12-21'), to: Temporal.PlainDate.from('2026-12-27') },
      ]])
    })

    it('should refuse a period of more than 31 days', async ({ app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'GET', url: '/me/shopping-list?from=2026-12-01&to=2027-01-15' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ parameter: 'to' }] })
    })
  })

  describe('setChecked (PUT /me/shopping-items/:ingredientId/checked)', () => {
    it('should pass the needs shown and the change, and answer 204', async ({ app }) => {
      expect.assertions(2)

      shoppingListService.setChecked.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({
        method: 'PUT',
        payload: { addedNeed: true, changedAt: CHANGED_AT, checked: true, needs: [{ mealPlanEntryId: MEAL_ID, quantity: 250, unitCode: 'g' }], recipeNeeds: [RECIPE_ID] },
        url: `/me/shopping-items/${INGREDIENT_ID}/checked`,
      })

      expect(response.statusCode).toBe(204)
      expect(shoppingListService.setChecked.mock.calls).toMatchObject([[
        principal,
        INGREDIENT_ID,
        { addedNeed: true, changedAt: Temporal.Instant.from(CHANGED_AT), isSet: true, needs: [{ mealPlanEntryId: MEAL_ID, unitCode: 'g' }], recipeNeeds: [RECIPE_ID] },
      ]])
    })
  })

  describe('setRemoved (PUT /me/shopping-items/:ingredientId/removed)', () => {
    it('should pass an undo as isSet false, and refuse a quantity that is not positive', async ({ app }) => {
      expect.assertions(4)

      shoppingListService.setRemoved.mockClear().mockResolvedValueOnce(undefined)

      const undone = await app.inject({
        method: 'PUT',
        payload: { addedNeed: false, changedAt: CHANGED_AT, needs: [], recipeNeeds: [], removed: false },
        url: `/me/shopping-items/${INGREDIENT_ID}/removed`,
      })
      const refused = await app.inject({
        method: 'PUT',
        payload: { addedNeed: false, changedAt: CHANGED_AT, needs: [{ mealPlanEntryId: MEAL_ID, quantity: 0, unitCode: 'g' }], recipeNeeds: [], removed: true },
        url: `/me/shopping-items/${INGREDIENT_ID}/removed`,
      })

      expect(undone.statusCode).toBe(204)
      expect(shoppingListService.setRemoved.mock.calls).toStrictEqual([[
        principal,
        INGREDIENT_ID,
        { addedNeed: false, changedAt: Temporal.Instant.from(CHANGED_AT), isSet: false, needs: [], recipeNeeds: [] },
      ]])
      expect(refused.statusCode).toBe(422)
      expect(refused.json()).toMatchObject({ errors: [{ pointer: '/needs/0/quantity' }] })
    })
  })

  describe('setAdded (PUT /me/shopping-items/:ingredientId/added)', () => {
    it.for([
      { case: 'a quantity with its unit', payload: { quantity: 2, unitCode: 'piece' }, status: 204 },
      { case: 'no quantity', payload: { quantity: null, unitCode: null }, status: 204 },
      { case: 'a quantity without its unit', payload: { quantity: 2, unitCode: null }, status: 422 },
    ])('should answer $status to $case', async ({ payload, status }, { app }) => {
      expect.assertions(1)

      shoppingListService.setAdded.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({
        method: 'PUT',
        payload: { changedAt: CHANGED_AT, ...payload },
        url: `/me/shopping-items/${INGREDIENT_ID}/added`,
      })

      expect(response.statusCode).toBe(status)
    })
  })

  describe('putAway (POST /me/shopping-list/put-away)', () => {
    const putAwayItem = {
      ingredientId: INGREDIENT_ID,
      stockItemId: STOCK_ITEM_ID,
      addedNeed: false,
      locationCode: 'pantry',
      needs: [{ mealPlanEntryId: MEAL_ID, quantity: 250, unitCode: 'g' }],
      quantity: 250,
      recipeNeeds: [],
      unitCode: 'g',
    }

    it('should pass the items and the change, and answer 204', async ({ app }) => {
      expect.assertions(2)

      shoppingListService.putAway.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'POST', payload: { changedAt: CHANGED_AT, items: [putAwayItem] }, url: '/me/shopping-list/put-away' })

      expect(response.statusCode).toBe(204)
      expect(shoppingListService.putAway.mock.calls).toMatchObject([[
        principal,
        { changedAt: Temporal.Instant.from(CHANGED_AT), items: [{ ingredientId: INGREDIENT_ID, stockItemId: STOCK_ITEM_ID, locationCode: 'pantry' }] },
      ]])
    })

    it.for([
      { case: 'no item', items: [], pointer: '/items' },
      { case: 'a quantity without its unit', items: [{ ...putAwayItem, unitCode: null }], pointer: '/items/0/unitCode' },
      { case: 'an id that is not a UUIDv7', items: [{ ...putAwayItem, stockItemId: '019b0f7e-0000-4000-8000-0000000000b1' }], pointer: '/items/0/stockItemId' },
    ])('should refuse $case', async ({ items, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'POST', payload: { changedAt: CHANGED_AT, items }, url: '/me/shopping-list/put-away' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer }] })
    })
  })

  describe('setRecipeNeeds (PUT /me/shopping-list/recipe-needs)', () => {
    const recipeNeed = { ingredientId: INGREDIENT_ID, quantity: 75, unitCode: 'g' }

    it('should pass the needs of the recipe and the change, and answer 204', async ({ app }) => {
      expect.assertions(2)

      shoppingListService.setRecipeNeeds.mockClear().mockResolvedValueOnce(undefined)

      const response = await app.inject({
        method: 'PUT',
        payload: { recipeId: RECIPE_ID, changedAt: CHANGED_AT, items: [recipeNeed] },
        url: '/me/shopping-list/recipe-needs',
      })

      expect(response.statusCode).toBe(204)
      expect(shoppingListService.setRecipeNeeds.mock.calls).toMatchObject([[
        principal,
        { recipeId: RECIPE_ID, changedAt: Temporal.Instant.from(CHANGED_AT), items: [{ ingredientId: INGREDIENT_ID, unitCode: 'g' }] },
      ]])
    })

    it.for([
      { case: 'no item', items: [], pointer: '/items' },
      { case: 'an ingredient twice', items: [recipeNeed, recipeNeed], pointer: '/items/1/ingredientId' },
      { case: 'a quantity that is not positive', items: [{ ...recipeNeed, quantity: 0 }], pointer: '/items/0/quantity' },
    ])('should refuse $case', async ({ items, pointer }, { app }) => {
      expect.assertions(2)

      const response = await app.inject({ method: 'PUT', payload: { recipeId: RECIPE_ID, changedAt: CHANGED_AT, items }, url: '/me/shopping-list/recipe-needs' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ errors: [{ pointer }] })
    })
  })
})
