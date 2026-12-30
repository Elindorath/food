import { describe, expect, it } from 'vitest'

import { ingredientFileSchema } from './ingredient-file-schema.ts'

const LEEK = {
  name: 'Leek, raw',
  sourceFoodId: 'one:1',
  aisle: 'produce',
  allergens: { GLUTEN: false, LACTOSE: null },
  carbs: 3.2,
  dietRank: 0,
  fat: 0,
  fiber: null,
  kcal: 30,
  kind: 'ingredient',
  measures: ['MASS'],
  nameFrom: 'one:1',
  protein: 1,
  unit: 'g',
}
const FILE = {
  format: 2,
  ingredients: [LEEK],
  sources: { one: { attribution: 'Source one, 2026', license: 'CC BY 4.0', title: 'One', version: '2026' } },
}

const isValid = (file: unknown) => {
  return ingredientFileSchema.safeParse(file).success
}

describe('ingredientFileSchema', () => {
  it('should read a file, with its unknown values', () => {
    expect.assertions(1)

    expect(ingredientFileSchema.parse(FILE).ingredients).toStrictEqual([{ ...LEEK, kind: 'INGREDIENT' }])
  })

  it.for([
    ['another format', { ...FILE, format: 1 }],
    ['a source without its attribution', { ...FILE, sources: {} }],
    ['a missing value', { ...FILE, ingredients: [{ ...LEEK, fiber: undefined }] }],
    ['an unknown diet rank', { ...FILE, ingredients: [{ ...LEEK, dietRank: 4 }] }],
    ['a negative value', { ...FILE, ingredients: [{ ...LEEK, fat: -1 }] }],
    ['a source food twice', { ...FILE, ingredients: [LEEK, { ...LEEK, name: 'Leek' }] }],
    ['a name twice, case and accents ignored', { ...FILE, ingredients: [{ ...LEEK, name: 'Café' }, { ...LEEK, name: 'CAFE', sourceFoodId: 'one:2' }] }],
  ])('should refuse %s', ([, file]) => {
    expect.assertions(1)

    expect(isValid(file)).toBe(false)
  })
})
