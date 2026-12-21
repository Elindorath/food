import { useQuery } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { getRecipeQueryOptions } from './gen/hooks/useGetRecipe'
import { toRecipeDetail } from './to-recipe-detail'
import { useCategories } from './use-categories'
import { useIngredientNames } from './use-ingredient-names'
import { useUnits } from './use-units'

type Recipe = Parameters<typeof toRecipeDetail>[0]
type References = Parameters<typeof toRecipeDetail>[1]

const HTTP_NOT_FOUND = 404

/** A recipe with the names of its ingredients, units and categories, once every one of them is loaded. */
export const useRecipeDetail = (recipeId: string) => {
  const recipe = useQuery(getRecipeQueryOptions({ path: { id: recipeId } }))
  const ingredientIds = recipe.data?.ingredients.map(({ ingredientId }) => {
    return ingredientId
  }) ?? []
  const ingredientNames = useIngredientNames(ingredientIds)
  const units = useUnits()
  const categories = useCategories()

  return {
    detail: detailOf(recipe.data, {
      categories: categories.data,
      ingredientNames: ingredientIds.length === 0 ? new Map<string, string>() : ingredientNames.data,
      units: units.data,
    }),
    failedQueries: [recipe, ingredientNames, units, categories].filter((query) => {
      return query.isError
    }),
    isNotFound: ResponseError.is(recipe.error) && recipe.error.status === HTTP_NOT_FOUND,
  }
}

const detailOf = (recipe: Recipe | undefined, { categories, ingredientNames, units }: Partial<References>) => {
  const isLoaded = recipe !== undefined && categories !== undefined && ingredientNames !== undefined && units !== undefined

  return isLoaded ? toRecipeDetail(recipe, { categories, ingredientNames, units }) : undefined
}
