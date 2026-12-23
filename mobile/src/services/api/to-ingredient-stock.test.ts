import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { missingItems, toIngredientStock } from './to-ingredient-stock'
import { unitsIn } from './units-stub'

import type { RecipeStockItem } from './gen/types/RecipeStockItem'

const units = [{ name: 'gramme', abbreviation: 'g', code: 'g' }]

const flour = (overrides: Partial<RecipeStockItem>): RecipeStockItem => {
  return {
    ingredientId: 'flour',
    name: 'Farine',
    inShoppingList: false,
    inStock: 250,
    isStaple: false,
    missing: 0,
    needed: 250,
    take: 250,
    unitCode: 'g',
    ...overrides,
  }
}

describe('to-ingredient-stock', () => {
  describe(toIngredientStock, () => {
    it('should say an ingredient the stock covers is in stock', () => {
      expect(toIngredientStock(i18n, flour({}), units)).toStrictEqual({ caption: 'En stock', tone: 'success' })
    })

    it('should round the lack up as the quantities are rounded', () => {
      expect(toIngredientStock(i18n, flour({ inStock: 125, missing: 62.5, needed: 187.5 }), units)?.caption).toBe('Manque 65 g')
    })

    it('should convert the lack to the chosen system, rounded up', () => {
      expect(toIngredientStock(i18n, flour({ inStock: 150, missing: 100 }), unitsIn('imperial'))?.caption).toBe('Manque 3 ¾ oz')
    })

    it('should say what the stock lacks, or that it holds none', () => {
      expect(toIngredientStock(i18n, flour({ inStock: 175, missing: 75, take: 175 }), units)).toStrictEqual({ caption: 'Manque 75 g', tone: 'warning' })
      expect(toIngredientStock(i18n, flour({ inStock: 0, missing: 250, take: 0 }), units)).toStrictEqual({ caption: 'Pas en stock', tone: 'warning' })
    })

    it('should say a missing ingredient is already in the shopping list', () => {
      expect(toIngredientStock(i18n, flour({ inShoppingList: true, inStock: 0, missing: 250 }), units))
        .toStrictEqual({ caption: 'Dans la liste de courses', tone: 'neutral' })
    })

    it('should say nothing of a basic', () => {
      expect(toIngredientStock(i18n, flour({ inStock: 0, isStaple: true }), units)).toBeUndefined()
    })
  })

  describe(missingItems, () => {
    it('should keep the ingredients the stock lacks and the shopping list does not hold', () => {
      const lacking = flour({ ingredientId: 'egg', missing: 2 })

      expect(missingItems([flour({}), lacking, flour({ inShoppingList: true, missing: 1 })])).toStrictEqual([lacking])
    })
  })
})
