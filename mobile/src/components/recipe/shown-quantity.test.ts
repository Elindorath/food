import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { unitsIn } from '@/services/api/units-stub'

import { unitOptions } from './recipe-form'
import { convertCount, formatAmount, proposedUnitCode, toShownBatch, unitLabel } from './shown-quantity'

const metric = unitsIn('metric')
const imperial = unitsIn('imperial')

/** The codes of the units offered in US units, with `selected` already chosen. */
const codes = (selected?: string) => {
  return unitOptions(imperial, selected).map(({ value }) => {
    return value
  })
}

describe('shown-quantity', () => {
  describe(formatAmount, () => {
    it.for([
      { bought: '0,71 oz', count: { quantity: 20, unitCode: 'g' }, shown: '0,71 oz' },
      { bought: '3 ¾ oz', count: { quantity: 100, unitCode: 'g' }, shown: '3 ½ oz' },
      { bought: '18 oz', count: { quantity: 500, unitCode: 'g' }, shown: '17 ½ oz' },
      { bought: '2 ¼ lb', count: { quantity: 1, unitCode: 'kg' }, shown: '2 ¼ lb' },
      { bought: '1 c. à c.', count: { quantity: 5, unitCode: 'ml' }, shown: '1 c. à c.' },
      { bought: '3 ½ c. à s.', count: { quantity: 50, unitCode: 'ml' }, shown: '3 ¼ c. à s.' },
      { bought: '8 ½ fl oz', count: { quantity: 25, unitCode: 'cl' }, shown: '8 ½ fl oz' },
    ])('should show $count.quantity $count.unitCode as $shown in US units, and $bought to buy', ({ bought, count, shown }) => {
      expect(formatAmount(i18n, count, { units: imperial })).toBe(shown)
      expect(formatAmount(i18n, count, { rounding: 'up', units: imperial })).toBe(bought)
    })

    it.for([
      { count: { quantity: 8, unitCode: 'oz' }, shown: '225 g' },
      { count: { quantity: 3, unitCode: 'lb' }, shown: '1,35 kg' },
      { count: { quantity: 1, unitCode: 'cup' }, shown: '235 ml' },
      { count: { quantity: 40, unitCode: 'fl-oz' }, shown: '1,2 l' },
    ])('should show $count.quantity $count.unitCode as $shown in the metric system', ({ count, shown }) => {
      expect(formatAmount(i18n, count, { units: metric })).toBe(shown)
    })

    it('should keep the quantities already in the chosen system, or in a unit of both', () => {
      expect(formatAmount(i18n, { quantity: 333, unitCode: 'g' }, { rounding: 'up', units: metric })).toBe('333 g')
      expect(formatAmount(i18n, { quantity: 1.5, unitCode: 'cup' }, { units: imperial })).toBe('1 ½ cup')
      expect(formatAmount(i18n, { quantity: 2, unitCode: 'tbsp' }, { units: imperial })).toBe('2 c. à s.')
      expect(formatAmount(i18n, { quantity: 6, unitCode: 'piece' }, { units: imperial })).toBe('6')
    })
  })

  describe(convertCount, () => {
    it('should not round a pound the API reads as 453.6 g up to the next half ounce', () => {
      expect(convertCount({ quantity: 453.6, unitCode: 'g' }, imperial, 'up')).toStrictEqual({ quantity: 16, unitCode: 'oz' })
    })

    it('should never show nothing of a small quantity', () => {
      expect(convertCount({ quantity: 0.1, unitCode: 'g' }, imperial)).toStrictEqual({ quantity: 0.01, unitCode: 'oz' })
    })
  })

  describe(toShownBatch, () => {
    it('should convert the text of the quantity with its unit, and keep a batch without quantity', () => {
      expect(toShownBatch(i18n, { quantity: '125', unitCode: 'g' }, imperial)).toStrictEqual({ quantity: '4,5', unitCode: 'oz' })
      expect(toShownBatch(i18n, { quantity: '1500.5', unitCode: 'g' }, metric)).toStrictEqual({ quantity: '1500,5', unitCode: 'g' })
      expect(toShownBatch(i18n, { quantity: '250', unitCode: 'g' }, imperial)).toStrictEqual({ quantity: '9', unitCode: 'oz' })
      expect(toShownBatch(i18n, { quantity: undefined, unitCode: undefined }, imperial)).toStrictEqual({ quantity: undefined, unitCode: undefined })
    })
  })

  describe(proposedUnitCode, () => {
    it('should propose the equivalent in the chosen system, when the ingredient takes it', () => {
      expect(proposedUnitCode('g', imperial, ['g', 'oz'])).toBe('oz')
      expect(proposedUnitCode('g', imperial, ['g'])).toBe('g')
      expect(proposedUnitCode('cup', metric)).toBe('ml')
      expect(proposedUnitCode('g', metric)).toBe('g')
      expect(proposedUnitCode('piece', imperial)).toBe('piece')
    })
  })

  describe(unitOptions, () => {
    it('should offer the units of the chosen system and of both, and the one selected', () => {
      expect(codes()).toStrictEqual(['cup', 'fl-oz', 'lb', 'oz', 'piece', 'tbsp', 'tsp'])
      expect(codes('g')).toContain('g')
    })
  })

  describe(unitLabel, () => {
    it('should name a unit by its abbreviation, its name without one, or its code once retired', () => {
      expect(unitLabel(metric, 'fl-oz')).toBe('fl oz')
      expect(unitLabel(metric, 'piece')).toBe('pièce')
      expect(unitLabel(metric, 'pinch')).toBe('pinch')
    })
  })
})
