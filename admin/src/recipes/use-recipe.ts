import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { deleteAnyRecipe } from '@/api/gen/clients/deleteAnyRecipe'
import { getRecipe } from '@/api/gen/clients/getRecipe'
import { listIngredients } from '@/api/gen/clients/listIngredients'
import { updateAnyRecipe } from '@/api/gen/clients/updateAnyRecipe'
import { keys } from '@/api/keys'
import { requireEtag } from '@/api/require-etag'
import { goTo } from '@/routing/use-route'

import { toDraft } from './recipe-draft'

import type { Recipe } from '@/api/gen/types/Recipe'
import type { RecipePatch } from '@/api/gen/types/RecipePatch'

type Update = { etag: string; patch: RecipePatch; }

// The most ingredients a recipe takes, and the most the API gives in a page.
const MAX_INGREDIENTS = 100

/** A recipe to edit, and what an administrator does with it. */
export const useRecipe = (id: string) => {
  const queryClient = useQueryClient()
  const options = recipeQueryOptions(id)
  const query = useQuery(options)

  const refreshLists = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.recipeLists }),
      queryClient.invalidateQueries({ queryKey: keys.summary }),
    ])
  }

  const update = useMutation({
    mutationFn: async ({ etag, patch }: Update) => {
      const answer = await updateAnyRecipe({ body: patch, headers: { 'If-Match': etag }, path: { id } })

      return toEditedRecipe(answer.data, requireEtag(answer.headers))
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(options.queryKey, saved)
      await refreshLists()
    },
  })

  const removal = useMutation({
    mutationFn: async () => {
      await deleteAnyRecipe({ path: { id } })
    },
    onSuccess: async () => {
      goTo('recipes')
      await refreshLists()
    },
  })

  return { query, removal, update }
}

/** The ingredients of a recipe, with their names and units. */
const readIngredients = async (recipe: Recipe) => {
  const ids = recipe.ingredients.map(({ ingredientId }) => {
    return ingredientId
  })

  if (ids.length === 0) {
    return []
  }

  const { items } = await listIngredients({ query: { ids, limit: MAX_INGREDIENTS } }).unwrap()

  return items
}

const recipeQueryOptions = (id: string) => {
  return queryOptions({
    // Read again each time it opens: an old version could not be saved.
    gcTime: 0,
    queryKey: [...keys.recipes, 'one', id],
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async ({ signal }) => {
      const answer = await getRecipe({ path: { id }, signal })

      return toEditedRecipe(answer.data, requireEtag(answer.headers))
    },
  })
}

/** A recipe with its version, and the fields of its form. */
const toEditedRecipe = async (recipe: Recipe, etag: string) => {
  const ingredients = await readIngredients(recipe)

  return { draft: toDraft(recipe, ingredients), etag, recipe }
}
