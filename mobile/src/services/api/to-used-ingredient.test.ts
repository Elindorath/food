import { describe, expect, it } from 'vitest'

import { toConsumedItems, toUsedIngredient } from './to-used-ingredient'

const stockState = { inShoppingList: false, isStaple: false, missing: 0 }

describe('to-used-ingredient', () => {
  describe(toUsedIngredient, () => {
    it('should show what is taken and what is left, in the unit of the recipe', () => {
      expect(toUsedIngredient({ ...stockState, ingredientId: 'flour', name: 'Farine', inStock: 1_000, needed: 250, take: 250, unitCode: 'g' })).toStrictEqual({
        ingredientId: 'flour',
        name: 'Farine',
        left: 750,
        needed: 250,
        taken: 250,
        unitCode: 'g',
      })
    })

    it('should leave nothing when cooking takes the whole stock', () => {
      expect(toUsedIngredient({ ...stockState, ingredientId: 'chocolate', name: 'Pépites', inStock: 100, needed: 200, take: 100, unitCode: 'g' })).toMatchObject({
        left: 0,
        needed: 200,
        taken: 100,
      })
    })

    it('should keep what is left to the hundredth', () => {
      expect(toUsedIngredient({ ...stockState, ingredientId: 'milk', name: 'Lait', inStock: 0.3, needed: 0.1, take: 0.1, unitCode: 'l' })).toMatchObject({ left: 0.2 })
    })
  })

  describe(toConsumedItems, () => {
    it('should send what is taken of each ingredient in the unit of the recipe', () => {
      expect(toConsumedItems([{ ingredientId: 'flour', name: 'Farine', left: 750, needed: 250, taken: 250, unitCode: 'g' }])).toStrictEqual([
        { ingredientId: 'flour', quantity: 250, unitCode: 'g' },
      ])
    })
  })
})
