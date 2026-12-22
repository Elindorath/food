import type { UsedIngredient } from '@/components/recipe/finished-recipe'
import type { UnitOption } from '@/components/recipe/recipe-form'

import type { CreateStockConsumption } from './gen/types/CreateStockConsumption'
import type { RecipeStockItem } from './gen/types/RecipeStockItem'

const HUNDREDTHS = 100

/** The items of `POST /me/stock-consumptions`: what is taken of each ingredient. */
const toConsumedItems = (ingredients: UsedIngredient[]): CreateStockConsumption['items'] => {
  return ingredients.map(({ ingredientId, taken, unitCode }) => {
    return { ingredientId, quantity: taken, unitCode }
  })
}

/** An ingredient of `GET /me/recipe-stock/{recipeId}`, as « Recette terminée » shows it. */
const toUsedIngredient = ({ ingredientId, name, inStock, needed, take, unitCode }: RecipeStockItem, units: UnitOption[]): UsedIngredient => {
  return {
    ingredientId,
    name,
    left: Math.max(0, Math.round((inStock - take) * HUNDREDTHS) / HUNDREDTHS),
    needed,
    taken: take,
    unit: units.find((unit) => {
      return unit.code === unitCode
    })?.abbreviation ?? '',
    unitCode,
  }
}

export { toConsumedItems, toUsedIngredient }
