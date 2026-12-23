import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { addRecentSearchMutationOptions } from './gen/hooks/useAddRecentSearch'
import { listRecentSearchesQueryOptions } from './gen/hooks/useListRecentSearches'
import { removeRecentSearchMutationOptions } from './gen/hooks/useRemoveRecentSearch'

import type { RecentSearches } from './gen/types/RecentSearches'

// The home of Search shows the most recent ones only.
const SHOWN_COUNT = 3

/**
 * The recent searches of the user, most recent first. `add` puts a text first; `remove` takes it out at once and puts
 * it back when the API refuses.
 */
export const useRecentSearches = () => {
  const queryClient = useQueryClient()
  const options = listRecentSearchesQueryOptions()
  const query = useQuery(options)
  const addition = useMutation({
    ...addRecentSearchMutationOptions(),
    onSuccess: (recent) => {
      queryClient.setQueryData(options.queryKey, recent)
    },
  })
  const removal = useMutation({
    ...removeRecentSearchMutationOptions<RecentSearches | undefined>(),
    onMutate: async ({ path }) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey })

      const previous = queryClient.getQueryData(options.queryKey)

      queryClient.setQueryData(options.queryKey, previous && {
        queries: previous.queries.filter((text) => {
          return text !== path.query
        }),
      })

      return previous
    },
    onError: (_error, _variables, previous) => {
      queryClient.setQueryData(options.queryKey, previous)
    },
  })

  return {
    queries: query.data?.queries.slice(0, SHOWN_COUNT) ?? [],
    add: (text: string) => {
      const trimmed = text.trim()

      if (trimmed.length > 0) {
        addition.mutate({ body: { query: trimmed } })
      }
    },
    remove: (text: string) => {
      removal.mutate({ path: { query: text } })
    },
  }
}
