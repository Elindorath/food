import { msg } from '@lingui/core/macro'

import { formatUnit } from '@/components/recipe/recipe-form'
import { formatScaledQuantity, roundUpQuantity } from '@/components/recipe/scaled-quantity'

import type { ListItemTone } from '@food/design-system'
import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { RecipeStockItem } from './gen/types/RecipeStockItem'

type IngredientStock = {
  caption: string;
  tone: ListItemTone;
}

/** The ingredients the stock lacks and the shopping list does not hold yet. */
const missingItems = (items: RecipeStockItem[]) => {
  return items.filter(({ inShoppingList, missing }) => {
    return missing > 0 && !inShoppingList
  })
}

/**
 * What the stock covers of an ingredient of the recipe, the lack rounded up like the quantities; nothing for a basic,
 * which the stock does not follow.
 */
const toIngredientStock = (i18n: I18n, item: RecipeStockItem, units: UnitOption[]): IngredientStock | undefined => {
  if (item.isStaple) {
    return undefined
  }

  if (item.missing === 0) {
    return { caption: i18n._(msg`En stock`), tone: 'success' }
  }

  if (item.inShoppingList) {
    return { caption: i18n._(msg`Dans la liste de courses`), tone: 'neutral' }
  }

  if (item.inStock === 0) {
    return { caption: i18n._(msg`Pas en stock`), tone: 'warning' }
  }

  const missing = [formatScaledQuantity(i18n, roundUpQuantity(item.missing, item.unitCode), item.unitCode), formatUnit(units.find(({ code }) => {
    return code === item.unitCode
  })) ?? item.unitCode].join(' ')

  return { caption: i18n._(msg`Manque ${missing}`), tone: 'warning' }
}

export { missingItems, toIngredientStock }
export type { IngredientStock }
