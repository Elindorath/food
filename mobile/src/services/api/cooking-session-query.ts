import { queryOptions } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { getRecipeCookingSession } from './gen/clients/getRecipeCookingSession'
import { getRecipeCookingSessionQueryKey } from './gen/hooks/useGetRecipeCookingSession'

import type { CookingSession } from './gen/types/CookingSession'

const HTTP_NOT_FOUND = 404

/** The latest session of the caller in progress for the recipe, or `null`. */
export const cookingSessionQueryOptions = (recipeId: string) => {
  return queryOptions({
    queryKey: getRecipeCookingSessionQueryKey({ path: { recipeId } }),
    queryFn: async ({ signal }): Promise<CookingSession | null> => {
      try {
        return await getRecipeCookingSession({ path: { recipeId }, signal }).unwrap()
      } catch (error) {
        if (ResponseError.is(error) && error.status === HTTP_NOT_FOUND) {
          return null
        }

        throw error
      }
    },
  })
}
