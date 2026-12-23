import { describe, expect, it } from 'vitest'

import { initialValues, isComplete, measureCaption, toggleMeasure, unitsOf } from './new-ingredient'

import type { MeasuredUnit } from './new-ingredient'

const units: MeasuredUnit[] = [
  { name: 'gramme', abbreviation: 'g', code: 'g', dimension: 'MASS' },
  { name: 'kilogramme', abbreviation: 'kg', code: 'kg', dimension: 'MASS' },
  { name: 'millilitre', abbreviation: 'ml', code: 'ml', dimension: 'VOLUME' },
  { name: 'pièce', abbreviation: '', code: 'piece', dimension: 'COUNT' },
  { name: 'pincée', abbreviation: '', code: 'pinch', dimension: 'COUNT' },
]

describe('new ingredient', () => {
  describe(initialValues, () => {
    it('should take the trimmed name, the grocery aisle and no measure', () => {
      expect(initialValues('  Tomates cerises ')).toStrictEqual({ name: 'Tomates cerises', aisleCode: 'grocery', measures: [] })
    })
  })

  describe(measureCaption, () => {
    it.for([
      { caption: 'g, kg', measure: 'MASS' as const },
      { caption: 'pièce, pincée', measure: 'COUNT' as const },
    ])('should list the units of $measure', ({ caption, measure }) => {
      expect(measureCaption(units, measure)).toBe(caption)
    })

    it('should leave out the units of the system not chosen', () => {
      const ounce: MeasuredUnit = { name: 'once', abbreviation: 'oz', code: 'oz', dimension: 'MASS', scale: 'metricMass', toBase: 28.349523125 }

      expect(measureCaption([...units, ounce], 'MASS')).toBe('g, kg')
    })
  })

  describe(unitsOf, () => {
    it('should keep the units of the measures, in their order', () => {
      expect(unitsOf(units, ['COUNT', 'MASS']).map(({ code }) => {
        return code
      })).toStrictEqual(['g', 'kg', 'piece', 'pinch'])
    })
  })

  describe(toggleMeasure, () => {
    it('should keep the measures in the order of the sheet', () => {
      expect(toggleMeasure(initialValues('Riz'), units, 'COUNT').measures).toStrictEqual(['COUNT'])
      expect(toggleMeasure({ ...initialValues('Riz'), measures: ['COUNT'] }, units, 'MASS').measures).toStrictEqual(['MASS', 'COUNT'])
    })

    it('should clear the default unit with its measure, and keep it with another', () => {
      const values = { ...initialValues('Riz'), measures: ['MASS' as const, 'COUNT' as const], unitCode: 'g' }

      expect(toggleMeasure(values, units, 'MASS')).toStrictEqual({ ...values, measures: ['COUNT'], unitCode: undefined })
      expect(toggleMeasure(values, units, 'COUNT')).toStrictEqual({ ...values, measures: ['MASS'] })
    })
  })

  describe(isComplete, () => {
    it('should need a name, a measure and a default unit', () => {
      const values = { ...initialValues('Riz'), measures: ['MASS' as const], unitCode: 'g' }

      expect(isComplete(values)).toBe(true)
      expect(isComplete({ ...values, name: '  ' })).toBe(false)
      expect(isComplete({ ...values, unitCode: undefined })).toBe(false)
    })
  })
})
