import { queryOptions } from '@tanstack/react-query'

import { getRecipe } from './gen/clients/getRecipe'
import { getRecipeQueryKey } from './gen/hooks/useGetRecipe'

import type { Recipe } from './gen/types/Recipe'

/** A recipe with the entity tag of its version, which `If-Match` sends back. */
type VersionedRecipe = {
  etag: string;
  recipe: Recipe;
}

/** The ids of the ingredients of the recipe, in its order. */
const ingredientIdsOf = ({ ingredients }: Pick<Recipe, 'ingredients'>) => {
  return ingredients.map(({ ingredientId }) => {
    return ingredientId
  })
}

const requireEtag = (etag: string | null) => {
  if (etag === null) {
    throw new TypeError('The recipe came without an ETag')
  }

  return etag
}

/** Read with `GET /recipes/{id}`, whose ETag the generated query options leave out. */
const versionedRecipeQueryOptions = (id: string) => {
  return queryOptions({
    queryKey: [...getRecipeQueryKey({ path: { id } }), 'versioned'],
    queryFn: async ({ signal }): Promise<VersionedRecipe> => {
      const { data: recipe, headers } = await getRecipe({ path: { id }, signal })

      return { etag: requireEtag(headers.get('ETag')), recipe }
    },
  })
}

export { ingredientIdsOf, requireEtag, versionedRecipeQueryOptions }
export type { VersionedRecipe }
