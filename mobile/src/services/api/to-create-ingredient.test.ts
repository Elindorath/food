import { describe, expect, it } from 'vitest'

import { toCreateIngredient } from './to-create-ingredient'

const ID = '019b0f7e-0000-7000-8000-0000000000c1'

describe(toCreateIngredient, () => {
  it('should send the trimmed name with the aisle, the measures and the default unit', () => {
    expect(toCreateIngredient({ name: ' Tomates cerises ', aisleCode: 'produce', measures: ['MASS', 'COUNT'], unitCode: 'piece' }, ID)).toStrictEqual({
      id: ID,
      name: 'Tomates cerises',
      defaultAisleCode: 'produce',
      defaultUnitCode: 'piece',
      measures: ['MASS', 'COUNT'],
    })
  })
})
