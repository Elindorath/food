import { describe, expect, it } from 'vitest'

import { toRecipePatch } from './to-recipe-patch'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

const formData: RecipeFormData = {
  cookingTime: 25,
  description: 'Doux',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [
    { ingredientId: 'i1', name: 'Potimarron', quantity: 800, unitCode: 'g' },
    { name: 'Nouveau', quantity: 1, unitCode: 'g' },
  ],
  photoUrl: 'file:///photo.jpg',
  preparationTime: 15,
  servings: 4,
  steps: [{ instruction: 'Couper.' }, { duration: 25, instruction: 'Cuire.' }],
  title: 'Velouté',
}

describe(toRecipePatch, () => {
  it('should send every member of the form, without id, photo, ingredient names or ingredients without id', () => {
    expect(toRecipePatch(formData)).toStrictEqual({
      cookDuration: 'PT25M',
      description: 'Doux',
      difficulty: 2,
      dishTypeCode: 'MAIN',
      ingredients: [{ ingredientId: 'i1', quantity: 800, unitCode: 'g' }],
      prepDuration: 'PT15M',
      servings: 4,
      steps: [{ duration: undefined, instruction: 'Couper.' }, { duration: 'PT25M', instruction: 'Cuire.' }],
      title: 'Velouté',
    })
  })

  it('should clear an empty description or duration with null, since a member left out is kept', () => {
    expect(toRecipePatch({ ...formData, cookingTime: 0, description: undefined, preparationTime: undefined })).toMatchObject({
      cookDuration: null,
      description: null,
      prepDuration: null,
    })
  })
})
