import { describe, expect, it } from 'vitest'

import { changeOf, groupByLocation, isExpiringSoon, upcomingDays } from './stock'

import type { StockItem } from './stock'

const today = Temporal.PlainDate.from('2026-11-09')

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

      expect(changeOf(original, { ...original, expiresOn: Temporal.PlainDate.from('2026-11-12'), quantity: '' })).toStrictEqual({ quantity: '' })
      expect(changeOf(original, { ...original, expiresOn: undefined, location: 'pantry' })).toStrictEqual({ expiresOn: undefined, location: 'pantry' })
    })
  })

  describe(upcomingDays, () => {
    it('should start at the beginning of today', () => {
      const days = upcomingDays(today, 3)

      expect(days).toStrictEqual([Temporal.PlainDate.from('2026-11-09'), Temporal.PlainDate.from('2026-11-10'), Temporal.PlainDate.from('2026-11-11')])
    })
  })
})
