import { describe, expect, it } from 'vitest'

import { toRecipePatch } from './to-recipe-patch'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'

const formData: RecipeFormData = {
  cookingTime: 25,
  description: 'Doux',
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [
    { ingredientId: 'i1', name: 'Potimarron', quantity: 800, unitCode: 'g' },
  ],
  photo: { id: PHOTO_ID, uri: 'file:///photo.jpg' },
  preparationTime: 15,
  servings: 4,
  steps: [{ instruction: 'Couper.' }, { duration: 25, instruction: 'Cuire.' }],
  title: 'Velouté',
}

describe(toRecipePatch, () => {
  it('should send every member of the form, without the recipe id, the unchanged photo or the ingredient names', () => {
    expect(toRecipePatch(formData, PHOTO_ID)).toStrictEqual({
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

  it('should send the photo once it is another one, and null once it is removed', () => {
    expect(toRecipePatch(formData)).toHaveProperty('photoId', PHOTO_ID)
    expect(toRecipePatch({ ...formData, photo: undefined }, PHOTO_ID)).toHaveProperty('photoId', null)
  })

  it('should clear an empty description or duration with null, since a member left out is kept', () => {
    expect(toRecipePatch({ ...formData, cookingTime: 0, description: undefined, preparationTime: undefined })).toMatchObject({
      cookDuration: null,
      description: null,
      prepDuration: null,
    })
  })
})
