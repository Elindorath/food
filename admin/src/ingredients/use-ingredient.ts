import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { deleteIngredient } from '@/api/gen/clients/deleteIngredient'
import { getAdminIngredient } from '@/api/gen/clients/getAdminIngredient'
import { updateIngredient } from '@/api/gen/clients/updateIngredient'
import { keys } from '@/api/keys'
import { requireEtag } from '@/api/require-etag'
import { goTo } from '@/routing/use-route'

import type { AdminIngredientPatch } from '@/api/gen/types/AdminIngredientPatch'

type Update = { etag: string; patch: AdminIngredientPatch; }

/** An ingredient with its version, and what an administrator does with it. */
export const useIngredient = (id: string) => {
  const queryClient = useQueryClient()
  const options = ingredientQueryOptions(id)
  const query = useQuery(options)

  const refreshLists = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.ingredientLists }),
      queryClient.invalidateQueries({ queryKey: keys.summary }),
    ])
  }

  const update = useMutation({
    mutationFn: async ({ etag, patch }: Update) => {
      const answer = await updateIngredient({ body: patch, headers: { 'If-Match': etag }, path: { id } })

      return { etag: requireEtag(answer.headers), ingredient: answer.data }
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(options.queryKey, saved)
      await refreshLists()
    },
  })

  const removal = useMutation({
    mutationFn: async () => {
      await deleteIngredient({ path: { id } })
    },
    onSuccess: async () => {
      goTo('ingredients')
      await refreshLists()
    },
  })

  return { query, removal, update }
}

const ingredientQueryOptions = (id: string) => {
  return queryOptions({
    // Read again each time it opens: an old version could not be saved.
    gcTime: 0,
    queryKey: [...keys.ingredients, 'one', id],
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async ({ signal }) => {
      const answer = await getAdminIngredient({ path: { id }, signal })

      return { etag: requireEtag(answer.headers), ingredient: answer.data }
    },
  })
}
