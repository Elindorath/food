import { useQuery } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { toRecipeDetail } from './to-recipe-detail'
import { useCategories } from './use-categories'
import { useIngredientNames } from './use-ingredient-names'
import { useUnits } from './use-units'
import { versionedRecipeQueryOptions } from './versioned-recipe'

type Recipe = Parameters<typeof toRecipeDetail>[0]
type References = Parameters<typeof toRecipeDetail>[1]

const HTTP_NOT_FOUND = 404
const NO_NAMES = new Map<string, string>()

const detailOf = (recipe: Recipe | undefined, { categories, ingredientNames, units }: Partial<References>) => {
  const isLoaded = recipe !== undefined && categories !== undefined && ingredientNames !== undefined && units !== undefined

  return isLoaded ? toRecipeDetail(recipe, { categories, ingredientNames, units }) : undefined
}

/** A recipe with the names of its ingredients, units and categories, once every one of them is loaded. */
const useRecipeDetail = (recipeId: string) => {
  const { ingredientNames, isNotFound, queries, versioned } = useVersionedRecipe(recipeId)
  const units = useUnits()
  const categories = useCategories()

  return {
    authorId: versioned?.recipe.authorId,
    detail: detailOf(versioned?.recipe, { categories: categories.data, ingredientNames, units: units.data }),
    etag: versioned?.etag,
    failedQueries: [...queries, units, categories].filter((query) => {
      return query.isError
    }),
    isNotFound,
  }
}

/** A recipe, the ETag of its version and the names of its ingredients. */
const useVersionedRecipe = (recipeId: string) => {
  const versioned = useQuery(versionedRecipeQueryOptions(recipeId))
  const ingredientIds = versioned.data?.recipe.ingredients.map(({ ingredientId }) => {
    return ingredientId
  }) ?? []
  const ingredientNames = useIngredientNames(ingredientIds)

  return {
    ingredientNames: ingredientIds.length === 0 ? NO_NAMES : ingredientNames.data,
    isNotFound: ResponseError.is(versioned.error) && versioned.error.status === HTTP_NOT_FOUND,
    queries: [versioned, ingredientNames],
    versioned: versioned.data,
  }
}

export { useRecipeDetail, useVersionedRecipe }
