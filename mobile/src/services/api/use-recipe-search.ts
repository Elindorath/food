import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { searchRecipes } from './gen/clients/searchRecipes'
import { toRecipeSummary } from './to-recipe-summary'

import type { InfiniteData } from '@tanstack/react-query'

import type { RecipeSearchPage } from './gen/types/RecipeSearchPage'
import type { RecipeSortKey } from './gen/types/RecipeSort'

const SEARCH_DELAY_MS = 250

/** Prefix of the key of every recipe search, to refresh them once a recipe changes. */
const recipeSearchesKey = [{ url: '/recipes' }] as const

/** The pages of a search; the first page has no cursor. */
const recipeSearchOptions = (q: string, sort: RecipeSortKey) => {
  /* eslint-disable perfectionist/sort-objects -- TanStack Query infers the page type from `queryFn` before `getNextPageParam`. */
  return infiniteQueryOptions({
    initialPageParam: '',
    queryKey: [...recipeSearchesKey, { q, sort }],
    select: selectResults,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = pageParam === '' ? {} : { cursor: pageParam }

      return searchRecipes({ query: { ...cursor, q, sort }, signal }).unwrap()
    },
    getNextPageParam: (page) => {
      return page.nextCursor ?? undefined
    },
  })
  /* eslint-enable perfectionist/sort-objects */
}

const selectResults = (pages: InfiniteData<RecipeSearchPage, string>) => {
  return {
    results: pages.pages.flatMap((page) => {
      return page.items.map((recipe) => {
        return toRecipeSummary(recipe)
      })
    }),
    total: pages.pages[0]?.total,
  }
}

/** The recipes matching the typed text once typing pauses, page after page. */
const useRecipeSearch = (query: string, sort: RecipeSortKey) => {
  const q = useDebouncedValue(query.trim(), SEARCH_DELAY_MS)
  const search = useInfiniteQuery({ ...recipeSearchOptions(q, sort), enabled: q !== '', placeholderData: keepPreviousData })
  const isTyped = query.trim() !== ''

  return {
    // A failed next page keeps the results already shown.
    isError: search.isError && !search.isFetchNextPageError,
    isLoading: isTyped && search.isPending,
    isLoadingMore: search.isFetchingNextPage,
    results: isTyped ? search.data?.results : undefined,
    total: search.data?.total,
    loadMore: () => {
      if (search.hasNextPage && !search.isFetching) {
        void search.fetchNextPage()
      }
    },
    retry: () => {
      void search.refetch()
    },
  }
}

export { recipeSearchesKey, useRecipeSearch }
