import { describe, expect, it } from 'vitest'

import { API_BASE_URL } from '@/utils/constants'

import { toRecipeSummary } from './to-recipe-summary'

import type { RecipeSummary } from './gen/types/RecipeSummary'

const recipe: RecipeSummary = {
  id: '019b0f7e-0000-7000-8000-00000000000a',
  cookDuration: 'PT1H',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  photoUrl: '/photos/p1?size=small',
  prepDuration: 'PT20M',
  ratingAverage: 4.5,
  ratingCount: 2,
  title: 'Tarte aux poireaux',
}

describe(toRecipeSummary, () => {
  it('should read the photo, the durations in minutes and the average rating', () => {
    expect(toRecipeSummary(recipe)).toStrictEqual({
      id: recipe.id,
      cookingTime: 60,
      difficulty: 2,
      dishTypeCode: 'MAIN',
      imageUrl: `${API_BASE_URL}/photos/p1?size=small`,
      preparationTime: 20,
      rating: 4.5,
      title: 'Tarte aux poireaux',
    })
  })

  it('should have no photo nor rating when the API has none', () => {
    const summary = toRecipeSummary({ ...recipe, photoUrl: null, ratingAverage: null, ratingCount: 0 })

    expect(summary.imageUrl).toBeUndefined()
    expect(summary.rating).toBeUndefined()
  })

  it('should read the missing ingredients of a search by ingredients only', () => {
    expect(toRecipeSummary({ ...recipe, missingIngredientCount: 2 }).missingIngredientCount).toBe(2)
    expect(toRecipeSummary({ ...recipe, missingIngredientCount: null })).not.toHaveProperty('missingIngredientCount')
  })
})
