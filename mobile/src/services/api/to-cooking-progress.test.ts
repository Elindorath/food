import { describe, expect, it } from 'vitest'

import { toChecks, toCookingProgress, versionOfEtag } from './to-cooking-progress'

import type { Recipe } from './gen/types/Recipe'

const recipe: Recipe = {
  authorId: 'author',
  id: 'crepes',
  photoId: null,
  cookDuration: 'PT10M',
  description: null,
  difficulty: 1,
  dishTypeCode: 'DESSERT',
  ingredients: [{ ingredientId: 'flour', quantity: 250, unitCode: 'g' }, { ingredientId: 'egg', quantity: 3, unitCode: 'piece' }],
  photoUrl: null,
  prepDuration: 'PT15M',
  servings: 4,
  steps: [{ duration: null, instruction: 'Mélanger' }, { duration: null, instruction: 'Cuire' }],
  title: 'Crêpes',
}

describe('to-cooking-progress', () => {
  describe(versionOfEtag, () => {
    it('should read the version a strong ETag names', () => {
      expect(versionOfEtag('"12"')).toBe(12)
    })

    it('should refuse a weak ETag', () => {
      expect(() => {
        return versionOfEtag('W/"12"')
      }).toThrow(TypeError)
    })
  })

  describe(toCookingProgress, () => {
    it('should give the rank of each checked ingredient and step, leaving out those the recipe does not have', () => {
      expect(toCookingProgress({ checkedIngredientIds: ['egg', 'sugar'], checkedStepPositions: [2, 3] }, recipe)).toStrictEqual({ ingredients: [1], steps: [1] })
    })
  })

  describe(toChecks, () => {
    it('should give the id of each checked ingredient and the position of each checked step', () => {
      expect(toChecks({ ingredients: [1, 0], steps: [0] }, recipe)).toStrictEqual({ checkedIngredientIds: ['egg', 'flour'], checkedStepPositions: [1] })
    })
  })
})
