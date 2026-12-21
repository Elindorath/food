import { describe, expect, it } from 'vitest'

import { toMealSlot, toPlannedMeal } from './to-planned-meal'
import { toRecipeSummary } from './to-recipe-summary'

import type { MealPlanEntry } from './gen/types/MealPlanEntry'

const entry: MealPlanEntry = {
  id: '019b0f7e-0000-7000-8000-0000000000d1',
  date: '2026-11-12',
  recipe: {
    id: '019b0f7e-0000-7000-8000-00000000000a',
    cookDuration: 'PT25M',
    difficulty: 2,
    dishTypeCode: 'MAIN',
    photoUrl: null,
    prepDuration: 'PT15M',
    ratingAverage: null,
    ratingCount: 0,
    title: 'Risotto',
  },
  recipeArchived: true,
  servings: 4,
  slot: 'DINNER',
}

describe(toPlannedMeal, () => {
  it('should read the day, the meal, the recipe and whether it was deleted', () => {
    expect(toPlannedMeal(entry)).toStrictEqual({
      id: entry.id,
      archived: true,
      date: Temporal.PlainDate.from('2026-11-12'),
      meal: 'dinner',
      recipe: toRecipeSummary(entry.recipe),
      servings: 4,
    })
  })

  it('should give back the slot of the API for each meal', () => {
    expect([toMealSlot('lunch'), toMealSlot('dinner')]).toStrictEqual(['LUNCH', 'DINNER'])
  })
})
