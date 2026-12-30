import { describe, expect, it } from 'vitest'

import { toDraft, toPatch } from './ingredient-draft'

import type { AdminIngredient } from '@/api/gen/types/AdminIngredient'

const ingredient: AdminIngredient = {
  id: 'i1',
  name: 'Farine',
  sourceFoodId: null,
  allergens: { GLUTEN: 'UNKNOWN', LACTOSE: 'ABSENT' },
  carbs: 71.5,
  curatedAt: null,
  defaultAisleCode: 'GROCERY',
  defaultUnitCode: 'G',
  diet: null,
  fat: null,
  fiber: null,
  kcal: 350,
  kind: 'INGREDIENT',
  protein: 10,
  unitCodes: ['G'],
}

describe('ingredient patch', () => {
  it('should be empty while nothing changed', () => {
    expect.hasAssertions()

    expect(toPatch(ingredient, toDraft(ingredient))).toStrictEqual({})
  })

  it('should only hold what changed', () => {
    expect.hasAssertions()

    const draft = { ...toDraft(ingredient), diet: 'VEGAN', fat: '1,2', gluten: 'PRESENT', kcal: '', kind: '' }

    expect(toPatch(ingredient, draft)).toStrictEqual({ allergens: { GLUTEN: 'PRESENT' }, diet: 'VEGAN', fat: 1.2, kcal: null, kind: null })
  })
})
