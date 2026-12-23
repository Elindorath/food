import { describe, expect, it } from 'vitest'

import { applyShoppingChanges } from './shopping-change'

import type { ShoppingListItem } from './gen/types/ShoppingListItem'
import type { ShoppingChange } from './shopping-change'

const CHANGED_AT = '2026-12-23T10:00:00Z'

const item = (name: string, overrides: Partial<ShoppingListItem> = {}): ShoppingListItem => {
  return { ingredientId: name, name, added: null, aisleCode: 'produce', needs: [], quantity: 2, recipeNeeds: [], status: 'TO_BUY', unitCode: 'piece', ...overrides }
}

const need = { mealPlanEntryId: 'm1', recipeId: 'r1', date: '2026-12-24', quantity: 2, recipeTitle: 'Tarte', slot: 'DINNER' as const, unitCode: 'piece' }

const add = (name: string, quantity: number | null = null): ShoppingChange => {
  return {
    body: { changedAt: CHANGED_AT, quantity, unitCode: quantity === null ? null : 'piece' },
    ingredient: { id: name, name, aisleCode: 'produce' },
    type: 'add',
  }
}

const check = (checked: ShoppingListItem, isChecked = true): ShoppingChange => {
  const { body, line } = statusOf(checked)

  return { body: { ...body, checked: isChecked }, line, type: 'check' }
}

const removeLeek = (isRemoved: boolean): ShoppingChange => {
  const { body, line } = statusOf(leek)

  return { body: { ...body, removed: isRemoved }, line, type: 'remove' }
}

const statusOf = ({ name, unitCode }: ShoppingListItem) => {
  return { body: { addedNeed: false, changedAt: CHANGED_AT, needs: [], recipeNeeds: [] }, line: { ingredientId: name, name, unitCode } }
}

const leek = item('Leek')
const pear = item('Pear')

describe(applyShoppingChanges, () => {
  it('should check only the line of the changed unit', () => {
    const grams = item('Leek', { unitCode: 'g' })

    expect(applyShoppingChanges({ items: [leek, grams], stocked: [] }, [check(leek)]).items)
      .toStrictEqual([{ ...leek, status: 'CHECKED' }, grams])
  })

  it('should keep the last of a check and its undo', () => {
    expect(applyShoppingChanges({ items: [leek], stocked: [] }, [check(leek), check(leek, false)]).items).toStrictEqual([leek])
  })

  it('should bring a removed item back where it was', () => {
    const list = { items: [leek, pear], stocked: [] }

    expect(applyShoppingChanges(list, [removeLeek(true)]).items).toStrictEqual([pear])
    expect(applyShoppingChanges(list, [removeLeek(true), removeLeek(false)]).items).toStrictEqual([leek, pear])
  })

  it('should put a new ingredient in its aisle by name, and out of those in stock', () => {
    const list = { items: [leek, pear, item('Milk', { aisleCode: 'dairy' })], stocked: [{ ingredientId: 'Onion', name: 'Onion', aisleCode: 'produce' }] }
    const { items, stocked } = applyShoppingChanges(list, [add('Onion')])

    expect(items.map(({ name }) => {
      return name
    })).toStrictEqual(['Leek', 'Onion', 'Pear', 'Milk'])
    expect(stocked).toStrictEqual([])
  })

  it('should check an ingredient added just before', () => {
    const onion = item('Onion', { unitCode: null })

    expect(applyShoppingChanges({ items: [], stocked: [] }, [add('Onion'), check(onion)]).items)
      .toMatchObject([{ name: 'Onion', added: { quantity: null, unitCode: null }, status: 'CHECKED' }])
  })

  it('should change the quantity of an item only added by hand, and leave to the API the total of a planned one', () => {
    const byHand = item('Leek', { added: { quantity: 2, unitCode: 'piece' } })
    const planned = item('Pear', { needs: [need], status: 'CHECKED' })
    const { items } = applyShoppingChanges({ items: [byHand, planned], stocked: [] }, [add('Leek', 5), add('Pear', 5)])

    expect(items).toMatchObject([
      { added: { quantity: 5 }, quantity: 5 },
      { added: { quantity: 5 }, quantity: 2, status: 'TO_BUY' },
    ])
  })

  it('should take the items put away out of the list', () => {
    const putAway: ShoppingChange = { body: { changedAt: CHANGED_AT, items: [] }, lines: [statusOf(leek).line], type: 'putAway' }

    expect(applyShoppingChanges({ items: [leek, pear], stocked: [] }, [putAway]).items).toStrictEqual([pear])
  })
})
