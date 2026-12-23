import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { formatAvoidedIngredient, formatSearchPreference, searchPreferencesOf, toSearchQuery } from './search-preferences'

const BUTTER = { id: '019b0f7e-0000-7000-8000-0000000000c2', name: 'Beurre' }
const MILK = { id: '019b0f7e-0000-7000-8000-0000000000c1', name: 'Lait' }

const preferences = { avoidedIngredients: [BUTTER, MILK], diet: 'vegetarian' as const, restrictions: ['lactoseFree' as const, 'glutenFree' as const] }

describe('search-preferences', () => {
  describe(searchPreferencesOf, () => {
    it('should apply the diet, then the restrictions, then the ingredients to avoid', () => {
      expect(searchPreferencesOf(preferences).map(({ key }) => {
        return key
      })).toStrictEqual(['diet', 'restriction:lactoseFree', 'restriction:glutenFree', `ingredient:${BUTTER.id}`, `ingredient:${MILK.id}`])
    })

    it('should apply no diet for an omnivore, and not avoid an ingredient chosen for the search', () => {
      expect(searchPreferencesOf({ ...preferences, diet: 'omnivore', restrictions: [] }, [BUTTER.id])).toStrictEqual([
        { ingredient: MILK, key: `ingredient:${MILK.id}`, kind: 'ingredient' },
      ])
    })
  })

  describe(toSearchQuery, () => {
    it('should send the diet, and the allergens and ingredients sorted', () => {
      expect(toSearchQuery(searchPreferencesOf(preferences))).toStrictEqual({
        diet: 'VEGETARIAN',
        excludedAllergens: ['GLUTEN', 'LACTOSE'],
        excludedIngredientIds: [MILK.id, BUTTER.id],
      })
    })

    it('should send no parameter without preferences', () => {
      expect(toSearchQuery([])).toStrictEqual({})
    })
  })

  describe(formatSearchPreference, () => {
    it('should name the diet, the restriction and the ingredient to avoid', () => {
      expect(searchPreferencesOf({ ...preferences, avoidedIngredients: [BUTTER], restrictions: ['glutenFree'] }).map((preference) => {
        return formatSearchPreference(i18n, preference)
      })).toStrictEqual(['Végétarien', 'Sans gluten', 'Sans beurre'])
    })
  })

  describe(formatAvoidedIngredient, () => {
    it('should lower the first letter of the name only', () => {
      expect(formatAvoidedIngredient(i18n, 'Pâte à tartiner LIGHT')).toBe('Sans pâte à tartiner LIGHT')
    })
  })
})
