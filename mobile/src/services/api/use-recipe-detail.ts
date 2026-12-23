import { useQuery } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { toRecipeDetail } from './to-recipe-detail'
import { useDishTypes } from './use-dish-types'
import { useIngredientNames } from './use-ingredient-names'
import { useIsAuthor } from './use-is-author'
import { useUnits } from './use-units'
import { ingredientIdsOf, versionedRecipeQueryOptions } from './versioned-recipe'

import type { UseQueryResult } from '@tanstack/react-query'

type Recipe = Parameters<typeof toRecipeDetail>[0]
type References = Parameters<typeof toRecipeDetail>[1]

const HTTP_NOT_FOUND = 404
const NO_NAMES = new Map<string, string>()

const detailOf = (recipe: Recipe | undefined, { dishTypes, ingredientNames, units }: Partial<References>) => {
  const isLoaded = recipe !== undefined && dishTypes !== undefined && ingredientNames !== undefined && units !== undefined

  return isLoaded ? toRecipeDetail(recipe, { dishTypes, ingredientNames, units }) : undefined
}

/** The reads that failed, or that wait for the network without anything to show. */
const unavailableAmong = (queries: UseQueryResult[]) => {
  return queries.filter(({ isError, isPaused, isPending }) => {
    return isError || (isPaused && isPending)
  })
}

/** A recipe with the names of its ingredients, units and dish type, once every one of them is loaded, the recipe as the API sends it, and whether the caller wrote it. */
const useRecipeDetail = (recipeId: string) => {
  const { ingredientNames, isNotFound, queries, versioned } = useVersionedRecipe(recipeId)
  const units = useUnits()
  const dishTypes = useDishTypes()
  const isAuthor = useIsAuthor(versioned?.recipe.authorId)

  return {
    detail: detailOf(versioned?.recipe, { dishTypes: dishTypes.data, ingredientNames, units: units.data }),
    failedQueries: unavailableAmong([...queries, units, dishTypes]),
    isAuthor,
    isNotFound,
    versioned,
  }
}

/** A recipe, the ETag of its version and the names of its ingredients. */
const useVersionedRecipe = (recipeId: string) => {
  const versioned = useQuery(versionedRecipeQueryOptions(recipeId))
  const ingredientIds = versioned.data === undefined ? [] : ingredientIdsOf(versioned.data.recipe)
  const ingredientNames = useIngredientNames(ingredientIds)

  return {
    ingredientNames: ingredientIds.length === 0 ? NO_NAMES : ingredientNames.data,
    isNotFound: ResponseError.is(versioned.error) && versioned.error.status === HTTP_NOT_FOUND,
    queries: [versioned, ingredientNames],
    versioned: versioned.data,
  }
}

export { unavailableAmong, useRecipeDetail, useVersionedRecipe }
