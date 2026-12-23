import { i18n } from '@lingui/core'
import { describe, expect, it } from 'vitest'

import { toExpiringItems } from './home'

import type { StockItem } from '@/components/stock/stock'

const today = Temporal.PlainDate.from('2026-11-09')

const units = [{ name: 'centilitres', abbreviation: 'cl', code: 'cl' }, { name: 'pièce', abbreviation: '', code: 'piece' }]

const item = (change: Partial<StockItem>): StockItem => {
  return { id: 'i', ingredientId: 'cream', name: 'Crème fraîche', isBasic: false, location: 'fridge', ...change }
}

describe(toExpiringItems, () => {
  it('should keep the batches to use within three days, expired ones first', () => {
    const items = [
      item({ id: 'later', expiresOn: Temporal.PlainDate.from('2026-11-13') }),
      item({ id: 'soon', expiresOn: Temporal.PlainDate.from('2026-11-12') }),
      item({ id: 'expired', expiresOn: Temporal.PlainDate.from('2026-11-08') }),
      item({ id: 'undated' }),
      item({ id: 'basic', expiresOn: Temporal.PlainDate.from('2026-11-10'), isBasic: true }),
    ]

    expect(toExpiringItems(items, { i18n, today, units }).map(({ id }) => {
      return id
    })).toStrictEqual(['expired', 'soon'])
  })

  it('should order the batches of a same day by name', () => {
    const expiresOn = Temporal.PlainDate.from('2026-11-10')
    const items = [item({ id: 'z', name: 'Courgettes', expiresOn }), item({ id: 'a', name: 'Beurre', expiresOn })]

    expect(toExpiringItems(items, { i18n, today, units }).map(({ name }) => {
      return name
    })).toStrictEqual(['Beurre', 'Courgettes'])
  })

  it('should name the unit as the stock does', () => {
    const expiresOn = Temporal.PlainDate.from('2026-11-10')
    const items = [
      item({ id: 'cl', expiresOn, quantity: '20', unitCode: 'cl' }),
      item({ id: 'piece', expiresOn, quantity: '2', unitCode: 'piece' }),
      item({ id: 'none', expiresOn }),
    ]

    expect(toExpiringItems(items, { i18n, today, units })).toStrictEqual([
      { id: 'cl', name: 'Crème fraîche', expiresOn, quantity: '20', unit: 'cl' },
      { id: 'piece', name: 'Crème fraîche', expiresOn, quantity: '2', unit: 'pièce' },
      { id: 'none', name: 'Crème fraîche', expiresOn, quantity: '', unit: undefined },
    ])
  })
})
