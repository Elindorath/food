import { formatScaledQuantity, scaleQuantity } from '@/components/recipe/scaled-quantity'
import { toIngredientStock } from '@/services/api/to-ingredient-stock'

import type { I18n } from '@lingui/core'

import type { Ingredient } from '@/components/recipe/ingredient-list'
import type { UnitOption } from '@/components/recipe/recipe-form'
import type { RecipeStockItem } from '@/services/api/gen/types/RecipeStockItem'
import type { DetailIngredient } from '@/services/api/to-recipe-detail'

type Scaling = {

  /** The servings shown over those of the recipe. */
  factor: number;
  i18n: I18n;
  units: UnitOption[];

  /** Once read, in consultation. */
  stock?: RecipeStockItem[];
}

/** The ingredients for the servings shown, each with what the stock covers of it. */
export const toShownIngredients = (ingredients: DetailIngredient[], { factor, i18n, stock, units }: Scaling): Ingredient[] => {
  return ingredients.map(({ ingredientId, name, quantity, unit, unitCode }) => {
    const item = stock?.find((stocked) => {
      return stocked.ingredientId === ingredientId
    })

    return {
      name,
      ...(item && toIngredientStock(i18n, item, units)),
      quantity: formatScaledQuantity(i18n, scaleQuantity(quantity, factor, unitCode), unitCode),
      unit,
    }
  })
}
