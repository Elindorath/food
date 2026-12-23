import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { formatScaledQuantity, roundUpQuantity, scaleQuantity } from './scaled-quantity'

describe('scaled-quantity', () => {
  describe(scaleQuantity, () => {
    it('should keep the quantity for the servings of the recipe', () => {
      expect(scaleQuantity(333, 1, 'g')).toBe(333)
    })

    it('should round grams and millilitres to 5, or to 1 below 10', () => {
      expect(scaleQuantity(250, 1.5, 'g')).toBe(375)
      expect(scaleQuantity(130, 1.5, 'ml')).toBe(195)
      expect(scaleQuantity(5, 1.5, 'g')).toBe(8)
    })

    it('should round pieces to the half and spoons to the quarter', () => {
      expect(scaleQuantity(3, 1.5, 'piece')).toBe(4.5)
      expect(scaleQuantity(3, 1.25, 'piece')).toBe(4)
      expect(scaleQuantity(1, 1.3, 'tbsp')).toBe(1.25)
    })

    it('should round US units to the quarter or the half, and less than an ounce to the hundredth', () => {
      expect(scaleQuantity(1, 1.3, 'cup')).toBe(1.25)
      expect(scaleQuantity(8, 1.3, 'oz')).toBe(10.5)
      expect(scaleQuantity(2, 1.4, 'fl-oz')).toBe(2.75)
      expect(scaleQuantity(0.5, 1.5, 'oz')).toBeCloseTo(0.75)
    })

    it('should never round below one step', () => {
      expect(scaleQuantity(1, 0.25, 'piece')).toBe(0.5)
    })

    it('should keep a vague quantity, and scale other units without rounding', () => {
      expect(scaleQuantity(1, 2, 'pinch')).toBe(1)
      expect(scaleQuantity(0.5, 1.5, 'kg')).toBe(0.75)
    })
  })

  describe(roundUpQuantity, () => {
    it('should round up to the step of the unit, and keep other units', () => {
      expect(roundUpQuantity(62.5, 'g')).toBe(65)
      expect(roundUpQuantity(2.5, 'g')).toBe(3)
      expect(roundUpQuantity(1.2, 'piece')).toBe(1.5)
      expect(roundUpQuantity(0.33, 'kg')).toBeCloseTo(0.33)
    })
  })

  describe(formatScaledQuantity, () => {
    it('should write the fractions of pieces and spoons as glyphs', () => {
      expect(formatScaledQuantity(i18n, 4.5, 'piece')).toBe('4 ½')
      expect(formatScaledQuantity(i18n, 0.25, 'tsp')).toBe('¼')
      expect(formatScaledQuantity(i18n, 2, 'piece')).toBe('2')
    })

    it('should write other quantities in the locale', () => {
      expect(formatScaledQuantity(i18n, 0.75, 'kg')).toBe('0,75')
    })
  })
})
