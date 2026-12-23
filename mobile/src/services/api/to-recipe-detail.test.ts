import { describe, expect, it } from 'vitest'

import { API_BASE_URL } from '@/utils/constants'

import { toRecipeDetail } from './to-recipe-detail'

import type { Recipe } from './gen/types/Recipe'

const FLOUR_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const EGG_ID = '019b0f7e-0000-7000-8000-0000000000c2'
const SALT_ID = '019b0f7e-0000-7000-8000-0000000000c3'

const recipe: Recipe = {
  authorId: '019b0f7e-0000-7000-8000-0000000000a1',
  id: '019b0f7e-0000-7000-8000-0000000000b1',
  photoId: '019b0f7e-0000-7000-8000-0000000000d1',
  cookDuration: 'PT0S',
  description: 'Pour 12 crêpes.',
  difficulty: 2,
  dishTypeCode: 'DESSERT',
  ingredients: [
    { ingredientId: FLOUR_ID, quantity: 250, unitCode: 'g' },
    { ingredientId: EGG_ID, quantity: 3, unitCode: 'piece' },
    { ingredientId: SALT_ID, quantity: 1, unitCode: 'pinch' },
  ],
  photoUrl: '/photos/p1?size=large',
  prepDuration: 'PT1H15M',
  servings: 4,
  steps: [{ duration: 'PT10M', instruction: 'Mélanger.' }, { duration: null, instruction: 'Cuire.' }],
  title: 'Crêpes',
}

const references = {
  dishTypes: [{ code: 'DESSERT', imageUrl: null, label: 'Dessert', rank: 30 }],
  ingredientNames: new Map([[EGG_ID, 'Œuf'], [FLOUR_ID, 'Farine'], [SALT_ID, 'Sel']]),
  units: [{ name: 'gramme', abbreviation: 'g', code: 'g' }, { name: 'pièce', abbreviation: '', code: 'piece' }],
}

describe(toRecipeDetail, () => {
  it('should read the durations in minutes and the dish type by label', () => {
    expect(toRecipeDetail(recipe, references)).toMatchObject({
      cookingTime: 0,
      description: 'Pour 12 crêpes.',
      difficulty: 2,
      dishType: 'Dessert',
      imageUrl: `${API_BASE_URL}/photos/p1?size=large`,
      preparationTime: 75,
      servings: 4,
      title: 'Crêpes',
    })
  })

  it('should show no dish type once it is retired', () => {
    expect(toRecipeDetail(recipe, { ...references, dishTypes: [] }).dishType).toBeUndefined()
  })

  it('should name each ingredient, with the abbreviation of its unit, its label without one, or its code once retired', () => {
    expect(toRecipeDetail(recipe, references).ingredients).toStrictEqual([
      { ingredientId: FLOUR_ID, name: 'Farine', quantity: 250, unit: 'g', unitCode: 'g' },
      { ingredientId: EGG_ID, name: 'Œuf', quantity: 3, unit: 'pièce', unitCode: 'piece' },
      { ingredientId: SALT_ID, name: 'Sel', quantity: 1, unit: 'pinch', unitCode: 'pinch' },
    ])
  })

  it('should give a duration only to the steps that have one', () => {
    expect(toRecipeDetail(recipe, references).steps).toStrictEqual([
      { duration: 10, instruction: 'Mélanger.' },
      { duration: undefined, instruction: 'Cuire.' },
    ])
  })

  it('should have no description nor photo when the API has none', () => {
    expect(toRecipeDetail({ ...recipe, description: null, photoUrl: null }, references)).toMatchObject({ description: undefined, imageUrl: undefined })
  })
})
