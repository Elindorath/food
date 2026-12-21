import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { defaultLocation, formatItemQuantity, formatItemSource, formatStockSummary, formatUsage, groupByAisle } from './shopping'

import type { ShoppingItem } from './shopping'

const units = [
  { name: 'grammes', abbreviation: 'g', code: 'g' },
  { name: 'pièce', abbreviation: '', code: 'piece' },
]

const item = (overrides: Partial<ShoppingItem>): ShoppingItem => {
  return {
    id: 'i1',
    name: 'Tomates',
    aisle: 'produce',
    checked: false,
    usages: [],
    ...overrides,
  }
}

const lunch = { date: Temporal.PlainDate.from('2026-11-11'), meal: 'lunch' as const, quantity: '3' }

describe('shopping', () => {
  describe('shopping formatters', () => {
    it('should write the quantity with the abbreviation of its unit', () => {
      expect(formatItemQuantity('125', 'g', units)).toBe('125 g')
      expect(formatItemQuantity('6', 'piece', units)).toBe('6')
      expect(formatItemQuantity(undefined, undefined, units)).toBe('')
    })

    it('should name each recipe once, or say the item was added by hand', () => {
      const usages = [
        { ...lunch, recipeTitle: 'Salade de tomates' },
        { ...lunch, recipeTitle: 'Ratatouille' },
        { ...lunch, meal: 'dinner' as const, recipeTitle: 'Ratatouille' },
      ]

      expect(formatItemSource(i18n, item({ usages }))).toBe('Pour : Salade de tomates, Ratatouille')
      expect(formatItemSource(i18n, item({}))).toBe('Ajouté à la main')
    })

    it('should write the meal an item is for', () => {
      expect(formatUsage(i18n, { ...lunch, recipeTitle: 'Salade de tomates' })).toBe('Salade de tomates · mer. 11, midi')
    })

    it('should lowercase the stocked ingredients after the first', () => {
      expect(formatStockSummary([{ id: 's1', name: 'Huile d’olive' }, { id: 's2', name: 'Sel' }, { id: 's3', name: 'Poivre' }]))
        .toBe('Huile d’olive, sel, poivre')
    })
  })

  describe(groupByAisle, () => {
    it('should keep the aisles that hold items, in the shop order', () => {
      const groups = groupByAisle(i18n, [item({ id: 'i1', aisle: 'grocery' }), item({ id: 'i2', aisle: 'produce' }), item({ id: 'i3', aisle: 'grocery' })])

      expect(groups.map(({ items, label }) => {
        return [label, items.map(({ id }) => {
          return id
        })]
      })).toStrictEqual([
        ['Fruits et légumes', ['i2']],
        ['Épicerie', ['i1', 'i3']],
      ])
    })
  })

  describe(defaultLocation, () => {
    it('should propose a location from the aisle', () => {
      expect(defaultLocation('dairy')).toBe('fridge')
      expect(defaultLocation('grocery')).toBe('pantry')
      expect(defaultLocation('frozen')).toBe('freezer')
    })
  })
})
