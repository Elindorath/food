import { describe, expect, it } from 'vitest'

import { API_BASE_URL } from '@/utils/constants'

import { toRecipeFormData } from './to-recipe-form-data'
import { toRecipePatch } from './to-recipe-patch'

import type { Recipe } from './gen/types/Recipe'

const recipe: Recipe = {
  authorId: '019b0f7e-0000-7000-8000-0000000000a1',
  id: '019b0f7e-0000-7000-8000-0000000000b1',
  photoId: null,
  cookDuration: 'PT1H30M',
  description: null,
  difficulty: 3,
  dishTypeCode: 'MAIN',
  ingredients: [{ ingredientId: 'i1', quantity: 800, unitCode: 'g' }, { ingredientId: 'i2', quantity: 1, unitCode: 'piece' }],
  photoUrl: null,
  prepDuration: 'PT0S',
  servings: 4,
  steps: [{ duration: null, instruction: 'Couper.' }, { duration: 'PT25M', instruction: 'Cuire.' }],
  title: 'Velouté',
}

const ingredientNames = new Map([['i1', 'Potimarron']])

describe(toRecipeFormData, () => {
  it('should give the durations in minutes and the units of the ingredients, and leave no time and no description empty', () => {
    expect(toRecipeFormData(recipe, ingredientNames, new Map([['i1', ['g', 'kg']]]))).toStrictEqual({
      cookingTime: 90,
      description: undefined,
      difficulty: 3,
      dishTypeCode: 'MAIN',
      ingredients: [
        { ingredientId: 'i1', name: 'Potimarron', quantity: 800, unitCode: 'g', unitCodes: ['g', 'kg'] },
        { ingredientId: 'i2', name: '', quantity: 1, unitCode: 'piece', unitCodes: undefined },
      ],
      photo: undefined,
      preparationTime: undefined,
      servings: 4,
      steps: [{ duration: undefined, instruction: 'Couper.' }, { duration: 25, instruction: 'Cuire.' }],
      title: 'Velouté',
    })
  })

  it('should give the photo of the recipe at its full address', () => {
    expect(toRecipeFormData({ ...recipe, photoId: 'p1', photoUrl: '/photos/p1?size=large' }, ingredientNames).photo)
      .toStrictEqual({ id: 'p1', uri: `${API_BASE_URL}/photos/p1?size=large` })
  })

  it('should give back the recipe once sent unchanged as a patch', () => {
    expect(toRecipePatch(toRecipeFormData(recipe, ingredientNames))).toStrictEqual({
      cookDuration: 'PT90M',
      description: null,
      difficulty: recipe.difficulty,
      dishTypeCode: recipe.dishTypeCode,
      ingredients: recipe.ingredients,
      prepDuration: null,
      servings: recipe.servings,
      steps: [{ duration: undefined, instruction: 'Couper.' }, { duration: 'PT25M', instruction: 'Cuire.' }],
      title: recipe.title,
    })
  })
})
