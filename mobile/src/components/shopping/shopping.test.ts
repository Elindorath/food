import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { formatItemQuantity, formatItemSource, formatStockSummary, formatUsage, groupByAisle } from './shopping'

import type { ShoppingItem } from './shopping'

const units = [
  { name: 'grammes', abbreviation: 'g', code: 'g' },
  { name: 'pièce', abbreviation: '', code: 'piece' },
]

const item = (overrides: Partial<ShoppingItem>): ShoppingItem => {
  return {
    id: 'i1',
    ingredientId: 'tomato',
    name: 'Tomates',
    aisle: 'produce',
    checked: false,
    usages: [],
    ...overrides,
  }
}

const lunch = { mealPlanEntryId: 'm1', date: Temporal.PlainDate.from('2026-11-11'), meal: 'lunch' as const, quantity: 3 }

describe('shopping', () => {
  describe('shopping formatters', () => {
    it('should write the quantity in the locale, with the abbreviation of its unit', () => {
      expect(formatItemQuantity(i18n, { quantity: 1.5, unitCode: 'g' }, units)).toBe('1,5 g')
      expect(formatItemQuantity(i18n, { quantity: 6, unitCode: 'piece' }, units)).toBe('6')
      expect(formatItemQuantity(i18n, {}, units)).toBe('')
    })

    it('should name each recipe once, or say the item was added by hand', () => {
      const usages = [
        { ...lunch, recipeTitle: 'Salade de tomates' },
        { ...lunch, recipeTitle: 'Ratatouille' },
        { ...lunch, meal: 'dinner' as const, recipeTitle: 'Ratatouille' },
      ]

      expect(formatItemSource(i18n, item({ usages }))).toBe('Pour : Salade de tomates, Ratatouille')
      expect(formatItemSource(i18n, item({ recipeNeeds: [{ recipeId: 'r1', quantity: 2, recipeTitle: 'Ratatouille' }, { recipeId: 'r2', quantity: 1, recipeTitle: 'Tian' }], usages })))
        .toBe('Pour : Salade de tomates, Ratatouille, Tian')
      expect(formatItemSource(i18n, item({}))).toBe('Ajouté à la main')
    })

    it('should write the meal an item is for', () => {
      expect(formatUsage(i18n, { ...lunch, recipeTitle: 'Salade de tomates' })).toBe('Salade de tomates · mer. 11, midi')
    })

    it('should lowercase the stocked ingredients after the first', () => {
      expect(formatStockSummary([
        { id: 's1', name: 'Huile d’olive', aisle: 'grocery' },
        { id: 's2', name: 'Sel', aisle: 'spices' },
        { id: 's3', name: 'Poivre', aisle: 'spices' },
      ]))
        .toBe('Huile d’olive, sel, poivre')
    })
  })

  describe(groupByAisle, () => {
    it('should group the items by aisle in the order of the aisles, and end with an unknown aisle, labeled by its code', () => {
      const aisles = [{ label: 'Fruits et légumes', value: 'produce' }, { label: 'Épicerie', value: 'grocery' }]
      const groups = groupByAisle(aisles, [
        item({ id: 'i4', aisle: 'drinks' }),
        item({ id: 'i1', aisle: 'grocery' }),
        item({ id: 'i2', aisle: 'produce' }),
        item({ id: 'i3', aisle: 'grocery' }),
      ])

      expect(groups.map(({ items, label }) => {
        return [label, items.map(({ id }) => {
          return id
        })]
      })).toStrictEqual([
        ['Fruits et légumes', ['i2']],
        ['Épicerie', ['i1', 'i3']],
        ['drinks', ['i4']],
      ])
    })
  })
})
