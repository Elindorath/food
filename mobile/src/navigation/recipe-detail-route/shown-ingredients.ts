import { msg } from '@lingui/core/macro'

import { formatScaledQuantity, scaleQuantity } from '@/components/recipe/scaled-quantity'
import { convertCount, unitLabel } from '@/components/recipe/shown-quantity'
import { toIngredientStock } from '@/services/api/to-ingredient-stock'

import type { I18n } from '@lingui/core'

import type { AvoidedIngredient } from '@/account/settings'
import type { Ingredient } from '@/components/recipe/ingredient-list'
import type { UnitOption } from '@/components/recipe/recipe-form'
import type { RecipeStockItem } from '@/services/api/gen/types/RecipeStockItem'
import type { DetailIngredient } from '@/services/api/to-recipe-detail'

type Scaling = {

  /** The servings shown over those of the recipe. */
  factor: number;

  i18n: I18n;
  units: UnitOption[];

  /** In consultation, the ingredients the food preferences avoid; « À éviter » prevails over the stock. */
  avoidedIngredientIds?: string[];

  /** Once read, in consultation. */
  stock?: RecipeStockItem[];
}

/** The ingredients of the recipe the food preferences avoid, in its order. */
const avoidedIngredientsOf = (ingredients: DetailIngredient[], avoided: AvoidedIngredient[]) => {
  const avoidedIds = new Set(avoided.map(({ id }) => {
    return id
  }))

  return ingredients.filter(({ ingredientId }) => {
    return avoidedIds.has(ingredientId)
  })
}

/** The ingredients for the servings shown, in the chosen unit system, each with what the stock covers of it. */
const toShownIngredients = (ingredients: DetailIngredient[], { avoidedIngredientIds = [], factor, i18n, stock, units }: Scaling): Ingredient[] => {
  return ingredients.map(({ ingredientId, name, quantity, unit, unitCode }) => {
    const item = stock?.find((stocked) => {
      return stocked.ingredientId === ingredientId
    })
    const isAvoided = avoidedIngredientIds.includes(ingredientId)
    const converted = convertCount({ quantity: quantity * factor, unitCode }, units)

    return {
      name,
      ...(item && toIngredientStock(i18n, item, units)),
      ...(isAvoided && { caption: i18n._(msg`À éviter`), tone: 'warning' as const }),
      quantity: converted === undefined
        ? formatScaledQuantity(i18n, scaleQuantity(quantity, factor, unitCode), unitCode)
        : formatScaledQuantity(i18n, converted.quantity, converted.unitCode),
      unit: converted === undefined ? unit : unitLabel(units, converted.unitCode),
    }
  })
}

export { avoidedIngredientsOf, toShownIngredients }
