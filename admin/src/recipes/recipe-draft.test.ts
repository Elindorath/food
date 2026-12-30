import { describe, expect, it } from 'vitest'

import { invalidMembersOf, toDraft, toPatch } from './recipe-draft'

import type { Recipe } from '@/api/gen/types/Recipe'

const recipe: Recipe = {
  authorId: 'u1',
  id: 'r1',
  photoId: null,
  cookDuration: 'PT45S',
  description: null,
  difficulty: 2,
  dishTypeCode: 'MAIN',
  ingredients: [{ ingredientId: 'i1', quantity: 1.5, unitCode: 'KG' }],
  photoUrl: null,
  prepDuration: 'PT1H30M',
  servings: 4,
  steps: [{ duration: 'PT30S', instruction: 'Mélanger' }, { duration: null, instruction: 'Cuire' }],
  title: 'Pain',
}
const flour = { id: 'i1', name: 'Farine', defaultAisleCode: 'GROCERY', defaultUnitCode: 'G', unitCodes: ['G', 'KG'] }
const initial = toDraft(recipe, [flour])

describe('recipe patch', () => {
  it('should be empty, and valid, while nothing changed', () => {
    expect.hasAssertions()

    expect(toPatch(recipe, initial, initial)).toStrictEqual({})
    expect(invalidMembersOf(initial, initial)).toStrictEqual(new Set())
  })

  it('should keep the seconds of a step whose duration was not typed again', () => {
    expect.hasAssertions()

    const steps = initial.steps.map((step, index) => {
      return index === 0 ? { ...step, instruction: 'Pétrir' } : { ...step, minutes: '20' }
    }).toReversed()

    expect(toPatch(recipe, initial, { ...initial, steps })).toStrictEqual({
      steps: [{ duration: 'PT20M', instruction: 'Cuire' }, { duration: 'PT30S', instruction: 'Pétrir' }],
    })
  })

  it('should clear a duration, and send the whole list of ingredients', () => {
    expect.hasAssertions()

    const ingredients = initial.ingredients.map((line) => {
      return { ...line, quantity: '0,5' }
    })

    expect(toPatch(recipe, initial, { ...initial, ingredients, prepMinutes: '' })).toStrictEqual({
      ingredients: [{ ingredientId: 'i1', quantity: 0.5, unitCode: 'KG' }],
      prepDuration: null,
    })
  })

  it('should refuse to open a recipe one of whose ingredients is missing', () => {
    expect.hasAssertions()

    expect(() => {
      return toDraft(recipe, [])
    }).toThrow('i1')
  })

  it('should tell the fields to correct', () => {
    expect.hasAssertions()

    const draft = { ...initial, cookMinutes: '1,5', servings: '0', title: ' ' }

    expect(invalidMembersOf(draft, initial)).toStrictEqual(new Set(['cookMinutes', 'servings', 'title']))
  })
})
