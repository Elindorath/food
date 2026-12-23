import { msg } from '@lingui/core/macro'

import { formatScaledQuantity, roundUpQuantity } from '@/components/recipe/scaled-quantity'
import { convertCount, unitLabel } from '@/components/recipe/shown-quantity'

import type { ListItemTone } from '@food/design-system'
import type { I18n } from '@lingui/core'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { RecipeStockItem } from './gen/types/RecipeStockItem'

type IngredientStock = {
  caption: string;
  tone: ListItemTone;
}

/** What the stock lacks, in the chosen unit system and rounded up as a cook measures it. */
const formatMissing = (i18n: I18n, { missing, unitCode }: RecipeStockItem, units: UnitOption[]) => {
  const shown = convertCount({ quantity: missing, unitCode }, units, 'up') ?? { quantity: roundUpQuantity(missing, unitCode), unitCode }

  return `${formatScaledQuantity(i18n, shown.quantity, shown.unitCode)} ${unitLabel(units, shown.unitCode)}`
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

  const missing = formatMissing(i18n, item, units)

  return { caption: i18n._(msg`Manque ${missing}`), tone: 'warning' }
}

export { missingItems, toIngredientStock }
export type { IngredientStock }
