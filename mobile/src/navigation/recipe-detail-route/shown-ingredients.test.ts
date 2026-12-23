import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { unitsIn } from '@/services/api/units-stub'

import { avoidedIngredientsOf, toShownIngredients } from './shown-ingredients'

const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c2'

const egg = { ingredientId: EGG_ID, name: 'Œuf', quantity: 3, unit: 'pièce', unitCode: 'piece' }
const flour = { ingredientId: FLOUR_ID, name: 'Farine', quantity: 250, unit: 'g', unitCode: 'g' }

const stocked = (ingredientId: string, name: string) => {
  return { ingredientId, name, inShoppingList: false, inStock: 500, isStaple: false, missing: 0, needed: 3, take: 3, unitCode: 'g' }
}

describe('shown-ingredients', () => {
  describe(avoidedIngredientsOf, () => {
    it('should keep the ingredients of the recipe to avoid, in its order', () => {
      expect(avoidedIngredientsOf([flour, egg], [{ id: EGG_ID, name: 'Œuf' }, { id: '019b0f7e-0000-7000-8000-0000000000c9', name: 'Lait' }])).toStrictEqual([egg])
    })
  })

  describe(toShownIngredients, () => {
    it('should say « À éviter » rather than what the stock covers', () => {
      const shown = toShownIngredients([flour, egg], { avoidedIngredientIds: [EGG_ID], factor: 1, i18n, stock: [stocked(FLOUR_ID, 'Farine'), stocked(EGG_ID, 'Œuf')], units: [] })

      expect(shown.map(({ caption, tone }) => {
        return { caption, tone }
      })).toStrictEqual([{ caption: 'En stock', tone: 'success' }, { caption: 'À éviter', tone: 'warning' }])
    })

    it('should scale, then convert to the chosen system and round once, the pieces kept', () => {
      const shown = toShownIngredients([flour, egg], { factor: 1.5, i18n, units: unitsIn('imperial') })

      expect(shown).toMatchObject([{ quantity: '13', unit: 'oz' }, { quantity: '4 ½', unit: 'pièce' }])
    })

    it('should show a recipe written in cups in millilitres in the metric system, and as written in the other', () => {
      const milk = { ingredientId: FLOUR_ID, name: 'Lait', quantity: 0.5, unit: 'cup', unitCode: 'cup' }

      expect(toShownIngredients([milk], { factor: 1, i18n, units: unitsIn('metric') })).toMatchObject([{ quantity: '120', unit: 'ml' }])
      expect(toShownIngredients([milk], { factor: 1, i18n, units: unitsIn('imperial') })).toMatchObject([{ quantity: '½', unit: 'cup' }])
    })
  })
})
