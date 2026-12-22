import { describe, expect, it } from 'vitest'

import { toBasic, toCreateStockItem, toStockItem, toStockItemPatch } from './to-stock-item'

const ITEM_ID = '019b0f7e-0000-7000-8000-0000000005a1'
const CHANGED_AT = '2026-12-22T10:00:00.000Z'

const butter = { name: 'Beurre', isBasic: false, location: 'fridge', quantity: '125', unitCode: 'g' }

describe('to-stock-item', () => {
  describe(toStockItem, () => {
    it('should show a batch with its date and a quantity to edit', () => {
      expect(toStockItem({
        id: ITEM_ID,
        ingredientId: 'butter',
        name: 'Beurre',
        bestBefore: '2026-12-24',
        locationCode: 'fridge',
        quantity: 0.5,
        unitCode: 'kg',
      })).toStrictEqual({
        id: ITEM_ID,
        ingredientId: 'butter',
        name: 'Beurre',
        expiresOn: Temporal.PlainDate.from('2026-12-24'),
        isBasic: false,
        location: 'fridge',
        quantity: '0.5',
        unitCode: 'kg',
      })
    })

    it('should leave out an unknown quantity and a missing date', () => {
      expect(toStockItem({ id: ITEM_ID, ingredientId: 'parsley', name: 'Persil', bestBefore: null, locationCode: 'produce', quantity: null, unitCode: null })).toMatchObject({
        expiresOn: undefined,
        quantity: undefined,
        unitCode: undefined,
      })
    })
  })

  describe(toBasic, () => {
    it('should show a staple as a basic without location', () => {
      expect(toBasic({ ingredientId: 'salt', name: 'Sel' })).toStrictEqual({ id: 'basic:salt', ingredientId: 'salt', name: 'Sel', isBasic: true })
    })
  })

  describe(toCreateStockItem, () => {
    it('should send the quantity typed with a decimal comma, with its unit', () => {
      expect(toCreateStockItem(ITEM_ID, 'butter', { ...butter, expiresOn: Temporal.PlainDate.from('2026-12-24'), quantity: '1,5' })).toStrictEqual({
        id: ITEM_ID,
        ingredientId: 'butter',
        bestBefore: '2026-12-24',
        locationCode: 'fridge',
        quantity: 1.5,
        unitCode: 'g',
      })
    })

    it('should send neither quantity nor unit when the quantity is empty', () => {
      expect(toCreateStockItem(ITEM_ID, 'butter', { ...butter, quantity: '' })).toMatchObject({ quantity: null, unitCode: null })
    })
  })

  describe(toStockItemPatch, () => {
    it('should send the quantity with its unit when either changed', () => {
      expect(toStockItemPatch({ unitCode: 'kg' }, { ...butter, quantity: '0,2', unitCode: 'kg' }, CHANGED_AT)).toStrictEqual({ changedAt: CHANGED_AT, quantity: 0.2, unitCode: 'kg' })
    })

    it('should clear the date and move the batch together', () => {
      expect(toStockItemPatch({ expiresOn: undefined, location: 'freezer' }, { ...butter, location: 'freezer' }, CHANGED_AT)).toStrictEqual({
        bestBefore: null,
        changedAt: CHANGED_AT,
        locationCode: 'freezer',
      })
    })

    it('should send nothing without a change it can write', () => {
      expect(toStockItemPatch({ name: 'Beurre doux' }, butter, CHANGED_AT)).toBeUndefined()
    })
  })
})
