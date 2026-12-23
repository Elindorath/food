import { parseQuantity } from '@/components/recipe/recipe-form'
import { convertCount } from '@/components/recipe/shown-quantity'
import { formatQuantityInput } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { ShoppingItem } from './shopping'

/** The quantity being typed and its unit. */
type Draft = { quantity: string; unitCode?: string; }

/** The quantity added by hand, with its unit, or none. */
type ShoppingItemChange = { quantity: number | null; unitCode: string | null; }

/** The quantity added by hand to `item`, in the chosen unit system and rounded up as the list shows it. */
const addedCount = (item: ShoppingItem | undefined, units: UnitOption[]) => {
  const { quantity, unitCode } = item?.added ?? {}

  return (quantity === undefined || unitCode === undefined) ? { quantity, unitCode } : (convertCount({ quantity, unitCode }, units, 'up') ?? { quantity, unitCode })
}

/** The change to write for an item added by hand only, or undefined when there is none. */
const changeOf = (item: ShoppingItem, draft: Draft, units: UnitOption[]): ShoppingItemChange | undefined => {
  const change = item.usages.length > 0 ? undefined : typedChange(draft)
  const shown = addedCount(item, units)
  const isUnchanged = change?.quantity === (shown.quantity ?? null) && change.unitCode === (shown.unitCode ?? null)

  return isUnchanged ? undefined : change
}

/** The quantity added by hand to `item`, as its field shows it. */
const draftOf = (item: ShoppingItem | undefined, i18n: I18n, units: UnitOption[]): Draft => {
  const { quantity, unitCode } = addedCount(item, units)

  return { quantity: quantity === undefined ? '' : formatQuantityInput(i18n, quantity), unitCode }
}

/** The quantity typed with its unit, none once cleared, or undefined while it lacks its unit or is invalid. */
const typedChange = ({ quantity, unitCode }: Draft): ShoppingItemChange | undefined => {
  if (quantity.trim() === '') {
    return { quantity: null, unitCode: null }
  }

  const value = parseQuantity(quantity)

  return (value === undefined || unitCode === undefined) ? undefined : { quantity: value, unitCode }
}

export { changeOf, draftOf }
export type { Draft, ShoppingItemChange }
