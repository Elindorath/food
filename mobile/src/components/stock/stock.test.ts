import { describe, expect, it } from 'vitest'

import { changeOf, groupByLocation, isExpiringSoon, toStockIngredients, upcomingDays } from './stock'

import type { StockItem } from './stock'

const today = Temporal.PlainDate.from('2026-11-09')

const dayOfMonth = (day: number) => {
  return Temporal.PlainDate.from(`2026-11-${String(day).padStart(2, '0')}`)
}

const item = (change: Partial<StockItem>): StockItem => {
  return { id: 'i', ingredientId: 'butter', name: 'Beurre', isBasic: false, location: 'fridge', ...change }
}

describe('stock', () => {
  describe(isExpiringSoon, () => {
    it('should keep the dates up to three days away', () => {
      expect(isExpiringSoon(item({ expiresOn: Temporal.PlainDate.from('2026-11-12') }), today)).toBe(true)
      expect(isExpiringSoon(item({ expiresOn: Temporal.PlainDate.from('2026-11-08') }), today)).toBe(true)
      expect(isExpiringSoon(item({ expiresOn: Temporal.PlainDate.from('2026-11-13') }), today)).toBe(false)
    })

    it('should leave out the items without a date and the basics', () => {
      expect(isExpiringSoon(item({}), today)).toBe(false)
      expect(isExpiringSoon(item({ expiresOn: Temporal.PlainDate.from('2026-11-10'), isBasic: true }), today)).toBe(false)
    })
  })

  describe(groupByLocation, () => {
    it('should follow the order of the locations and skip the empty ones', () => {
      const locations = [{ label: 'Frigo', value: 'fridge' }, { label: 'Congélateur', value: 'freezer' }, { label: 'Placard', value: 'pantry' }]
      const groups = groupByLocation(locations, [item({ id: 'a', location: 'pantry' }), item({ id: 'b', location: 'fridge' })])

      expect(groups.map(({ label }) => {
        return label
      })).toStrictEqual(['Frigo', 'Placard'])
    })
  })

  describe(changeOf, () => {
    it('should keep the fields that changed, a cleared one included', () => {
      const original = item({ expiresOn: Temporal.PlainDate.from('2026-11-12'), quantity: '250', unitCode: 'g' })

      expect(changeOf(original, { ...original, expiresOn: Temporal.PlainDate.from('2026-11-12'), quantity: '' })).toStrictEqual({ quantity: '', unitCode: 'g' })
      expect(changeOf(original, { ...original, expiresOn: undefined, location: 'pantry' })).toStrictEqual({ expiresOn: undefined, location: 'pantry' })
    })
  })

  describe('a batch counted in another unit', () => {
    it('should keep the unit with the quantity, whichever changed', () => {
      const original = item({ quantity: '9', unitCode: 'oz' })

      expect(changeOf(original, { ...original, quantity: '8' })).toStrictEqual({ quantity: '8', unitCode: 'oz' })
      expect(changeOf(original, { ...original, unitCode: 'lb' })).toStrictEqual({ quantity: '9', unitCode: 'lb' })
    })
  })

  describe(toStockIngredients, () => {
    it('should list each ingredient once, those to use soon first by date, then the others by name, without the basics', () => {
      const ingredients = toStockIngredients([
        item({ id: '1', ingredientId: 'onion', name: 'Oignon' }),
        item({ id: '2', ingredientId: 'cream', name: 'Crème', expiresOn: dayOfMonth(11) }),
        item({ id: '3', ingredientId: 'butter', name: 'Beurre', expiresOn: dayOfMonth(30) }),
        item({ id: '4', ingredientId: 'zucchini', name: 'Courgette', expiresOn: dayOfMonth(10) }),
        item({ id: '5', ingredientId: 'zucchini', name: 'Courgette', expiresOn: dayOfMonth(12) }),
        item({ id: '6', ingredientId: 'salt', name: 'Sel', isBasic: true, location: undefined }),
      ], today)

      expect(ingredients.map(({ ingredientId, batches, expiringOn }) => {
        return { ingredientId, batches: batches.length, expiringOn: expiringOn?.toString() }
      })).toStrictEqual([
        { ingredientId: 'zucchini', batches: 2, expiringOn: '2026-11-10' },
        { ingredientId: 'cream', batches: 1, expiringOn: '2026-11-11' },
        { ingredientId: 'butter', batches: 1, expiringOn: undefined },
        { ingredientId: 'onion', batches: 1, expiringOn: undefined },
      ])
    })
  })

  describe(upcomingDays, () => {
    it('should start at the beginning of today', () => {
      const days = upcomingDays(today, 3)

      expect(days).toStrictEqual([Temporal.PlainDate.from('2026-11-09'), Temporal.PlainDate.from('2026-11-10'), Temporal.PlainDate.from('2026-11-11')])
    })
  })
})
