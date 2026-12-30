import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { describe, expect, it } from 'vitest'

import { planImport } from './import-plan.ts'

import type { ImportedValues, StoredIngredient } from './import-plan.ts'
import type { ImportedIngredient } from './ingredient-file-schema.ts'

const LEEK: ImportedIngredient = {
  name: 'Leek, raw',
  sourceFoodId: 'one:1',
  aisle: 'produce',
  allergens: { GLUTEN: false, LACTOSE: null },
  carbs: 3.25,
  dietRank: 0,
  fat: 0,
  fiber: null,
  kcal: 30,
  kind: 'INGREDIENT',
  measures: ['MASS'],
  nameFrom: 'one:1',
  protein: 1,
  unit: 'g',
}

const LEEK_VALUES: ImportedValues = {
  name: 'Leek, raw',
  sourceFoodId: 'one:1',
  carbs: new Decimal('3.3'),
  defaultAisleCode: 'produce',
  defaultUnitCode: 'g',
  dietRank: 0,
  fat: new Decimal('0'),
  fiber: null,
  kcal: new Decimal('30'),
  kind: 'INGREDIENT',
  protein: new Decimal('1'),
}

const STORED_LEEK: StoredIngredient = { id: '019b0f7e-0000-7000-8000-0000000f0001', ...LEEK_VALUES }

describe(planImport, () => {
  it('should create an ingredient, its unknown value kept unknown', () => {
    expect.assertions(1)

    expect(planImport([], [LEEK])).toStrictEqual({ created: [LEEK_VALUES], kept: [], skipped: [], unchangedCount: 0, updated: [] })
  })

  it('should leave an ingredient imported before with the same values', () => {
    expect.assertions(1)

    expect(planImport([STORED_LEEK], [LEEK])).toStrictEqual({ created: [], kept: [], skipped: [], unchangedCount: 1, updated: [] })
  })

  it('should tell an unknown value from zero', () => {
    expect.assertions(1)

    expect(planImport([STORED_LEEK], [{ ...LEEK, fiber: 0 }]).updated).toStrictEqual([{ ...STORED_LEEK, fiber: new Decimal('0') }])
  })

  it('should find an ingredient by its source food when its name changes', () => {
    expect.assertions(1)

    expect(planImport([STORED_LEEK], [{ ...LEEK, name: 'Leek' }]).updated).toStrictEqual([{ ...STORED_LEEK, name: 'Leek' }])
  })

  it('should find an ingredient by its name when its source food has left the file', () => {
    expect.assertions(1)

    expect(planImport([STORED_LEEK], [{ ...LEEK, sourceFoodId: 'two:7' }]).updated).toStrictEqual([{ ...STORED_LEEK, sourceFoodId: 'two:7' }])
  })

  it('should skip a name taken by an ingredient of another origin, case and accents ignored', () => {
    expect.assertions(1)

    const cafe = { ...LEEK, name: 'Cafe' }
    const ofUser = { ...STORED_LEEK, name: 'CAFÉ', sourceFoodId: null, kcal: null, kind: null }

    expect(planImport([ofUser], [cafe])).toStrictEqual({ created: [], kept: [], skipped: [cafe], unchangedCount: 0, updated: [] })
  })
})
