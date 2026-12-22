import { describe, expect, it } from 'vitest'

import { countErrors, parseQuantity, toFormData, toFormValues, validate } from './recipe-form'

describe('recipeForm', () => {
  it('should parse quantities with a decimal comma', () => {
    expect(parseQuantity('1,5')).toBe(1.5)
    expect(parseQuantity('0')).toBeUndefined()
    expect(parseQuantity('')).toBeUndefined()
  })

  it('should count the title, difficulty, dish type, quantity and unit errors', () => {
    const values = {
      ...toFormValues(),
      ingredients: [{ ingredientId: 'flour', name: 'Farine', key: 'i1', quantity: 'beaucoup', unitCode: '' }],
    }

    expect(countErrors(validate(values))).toBe(5)
  })

  it('should trim the values and leave out the empty steps', () => {
    const formData = toFormData({
      ...toFormValues(),
      description: ' ',
      difficulty: '2',
      preparationTime: '20',
      steps: [{ duration: '5', instruction: ' Mélanger. ', key: 's1' }, { duration: '', instruction: '', key: 's2' }],
      title: ' Cookies ',
    })

    expect(formData).toMatchObject({
      description: undefined,
      difficulty: 2,
      preparationTime: 20,
      steps: [{ duration: 5, instruction: 'Mélanger.' }],
      title: 'Cookies',
    })
  })
})
