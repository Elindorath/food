import { describe, expect, it } from 'vitest'

import { toRatingWrite, toRecipeReviews } from './to-recipe-reviews'

const CHANGED_AT = '2026-12-22T20:00:00.000Z'

describe('to-recipe-reviews', () => {
  describe(toRecipeReviews, () => {
    it('should leave out what the API sends as null', () => {
      expect.assertions(1)
      expect(toRecipeReviews({ recipeId: 'recipe', ratingAverage: null, ratingCount: 0, remark: null, value: null })).toStrictEqual({
        average: undefined,
        count: 0,
        remark: undefined,
        value: undefined,
      })
    })
  })

  describe(toRatingWrite, () => {
    it('should trim the remark and send a blank one as none', () => {
      expect.assertions(2)
      expect(toRatingWrite({ remark: ' Moins de sucre ', value: 4 }, CHANGED_AT)).toStrictEqual({ changedAt: CHANGED_AT, remark: 'Moins de sucre', value: 4 })
      expect(toRatingWrite({ remark: '  ', value: 4 }, CHANGED_AT)).toStrictEqual({ changedAt: CHANGED_AT, remark: null, value: 4 })
    })

    it('should remove the remark with the rating', () => {
      expect.assertions(1)
      expect(toRatingWrite({ remark: 'Parfait' }, CHANGED_AT)).toStrictEqual({ changedAt: CHANGED_AT, remark: null, value: null })
    })
  })
})
