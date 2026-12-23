import { describe, expect, it } from 'vitest'

import { toCreateRecipe } from './to-create-recipe'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

const ID = '019b0f7e-0000-7000-8000-0000000000b1'

const formData: RecipeFormData = {
  cookingTime: 0,
  description: 'Doux',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [
    { ingredientId: 'i1', name: 'Potimarron', quantity: 800, unitCode: 'g' },
    { ingredientId: 'i2', name: 'Crème', quantity: 10.5, unitCode: 'cl' },
  ],
  photo: { id: '019b0f7e-0000-7000-8000-0000000000d1', uri: 'file:///photo.jpg' },
  preparationTime: 15,
  servings: 4,
  steps: [{ instruction: 'Couper.' }, { duration: 25, instruction: 'Cuire.' }],
  title: 'Velouté',
}

describe(toCreateRecipe, () => {
  it('should write the durations in ISO 8601 and name the photo by its id and leave the ingredient names out', () => {
    expect(toCreateRecipe(formData, ID)).toStrictEqual({
      id: ID,
      photoId: '019b0f7e-0000-7000-8000-0000000000d1',
      cookDuration: undefined,
      description: 'Doux',
      difficulty: 2,
      dishTypeCode: 'MAIN',
      ingredients: [
        { ingredientId: 'i1', quantity: 800, unitCode: 'g' },
        { ingredientId: 'i2', quantity: 10.5, unitCode: 'cl' },
      ],
      prepDuration: 'PT15M',
      servings: 4,
      steps: [{ duration: undefined, instruction: 'Couper.' }, { duration: 'PT25M', instruction: 'Cuire.' }],
      title: 'Velouté',
    })
  })
})
