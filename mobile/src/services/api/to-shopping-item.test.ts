import { describe, expect, it } from 'vitest'

import { toShoppingItem } from './to-shopping-item'

const MEAL_ID = '019b0f7e-0000-7000-8000-0000000000d1'

describe(toShoppingItem, () => {
  it('should name an item by its ingredient and unit, with the meals and recipes that need it', () => {
    expect.assertions(1)

    expect(toShoppingItem({
      ingredientId: 'flour',
      name: 'Farine',
      added: null,
      aisleCode: 'grocery',
      needs: [{ mealPlanEntryId: MEAL_ID, recipeId: 'r1', date: '2099-01-08', quantity: 250, recipeTitle: 'Crêpes', slot: 'DINNER', unitCode: 'g' }],
      quantity: 250,
      recipeNeeds: [{ recipeId: 'r2', quantity: 100, recipeTitle: 'Cookies', unitCode: 'g' }],
      status: 'CHECKED',
      unitCode: 'g',
    })).toStrictEqual({
      id: 'flour:g',
      ingredientId: 'flour',
      name: 'Farine',
      added: undefined,
      aisle: 'grocery',
      checked: true,
      quantity: 250,
      recipeNeeds: [{ recipeId: 'r2', quantity: 100, recipeTitle: 'Cookies' }],
      unitCode: 'g',
      usages: [{ mealPlanEntryId: MEAL_ID, date: Temporal.PlainDate.from('2099-01-08'), meal: 'dinner', quantity: 250, recipeTitle: 'Crêpes' }],
    })
  })

  it('should keep an item added by hand without quantity', () => {
    expect.assertions(1)

    expect(toShoppingItem({
      ingredientId: 'lemon',
      name: 'Citron',
      added: { quantity: null, unitCode: null },
      aisleCode: 'produce',
      needs: [],
      quantity: null,
      recipeNeeds: [],
      status: 'TO_BUY',
      unitCode: null,
    })).toMatchObject({ id: 'lemon:', added: { quantity: undefined, unitCode: undefined }, checked: false, quantity: undefined, usages: [] })
  })
})
