import { infiniteQueryOptions, keepPreviousData, queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { useIsOnline } from '../network/use-is-online'

import { searchRecipes } from './gen/clients/searchRecipes'
import { toRecipeSummary } from './to-recipe-summary'
import { typedQuery } from './typed-query'

import type { InfiniteData } from '@tanstack/react-query'

import type { RecipeFilterQuery } from '@/components/search/recipe-filters'

import type { RecipeSearchPage } from './gen/types/RecipeSearchPage'
import type { RecipeSortKey } from './gen/types/RecipeSort'

const SEARCH_DELAY_MS = 250

/** Prefix of the key of every recipe search, to refresh them once a recipe changes. */
const recipeSearchesKey = [{ url: '/recipes' }] as const

type RecipeSearch = {
  filters: RecipeFilterQuery;
  ingredientIds: string[];
  q: string;
  sort: RecipeSortKey;
}

type RecipeSearchOptions = {
  filters?: RecipeFilterQuery;
  ingredientIds?: string[];

  /** The filters alone search, without text nor ingredients. */
  isFiltered?: boolean;
}

const recipeCountOptions = (parameters: ReturnType<typeof searchQueryOf>) => {
  return queryOptions({
    ...typedQuery,
    queryKey: [...recipeSearchesKey, parameters, 'count'],
    queryFn: async ({ signal }) => {
      const page = await searchRecipes({ query: { ...parameters, limit: 1 }, signal }).unwrap()

      return page.total
    },
  })
}

/** The pages of a search by text, ingredients and filters; the first page has no cursor. */
const recipeSearchOptions = (search: RecipeSearch) => {
  return infiniteQueryOptions({
    ...typedQuery,
    initialPageParam: '',
    queryKey: [...recipeSearchesKey, searchQueryOf(search)],
    select: selectResults,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = pageParam === '' ? {} : { cursor: pageParam }

      return searchRecipes({ query: { ...cursor, ...searchQueryOf(search) }, signal }).unwrap()
    },
    getNextPageParam: (page) => {
      return page.nextCursor ?? undefined
    },
  })
}

/** The parameters of `GET /recipes` but the page. */
const searchQueryOf = ({ filters, ingredientIds, q, sort }: RecipeSearch) => {
  return { ...(q !== '' && { q }), ...(ingredientIds.length > 0 && { ingredientIds }), ...filters, sort }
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

const sortedIds = (ingredientIds: string[]) => {
  // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; the spread made the copy.
  return [...ingredientIds].sort((left, right) => {
    return left.localeCompare(right)
  })
}

/**
 * How many recipes the search would find with `filters`, once they stop changing; `undefined` while not `enabled` or
 * before the first answer.
 */
const useRecipeCount = (query: string, { enabled, filters = {}, ingredientIds = [] }: Omit<RecipeSearchOptions, 'isFiltered'> & { enabled: boolean; }) => {
  const parameters = useDebouncedValue(useSameSearch(searchQueryOf({ filters, ingredientIds: sortedIds(ingredientIds), q: query.trim(), sort: 'RELEVANCE' })), SEARCH_DELAY_MS)
  const count = useQuery({ ...recipeCountOptions(parameters), enabled, placeholderData: keepPreviousData })

  return enabled ? count.data : undefined
}

/**
 * The recipes matching the typed text once typing pauses, having one of `ingredientIds` and within `filters`, page
 * after page. Without text nor ingredients, there is no search unless `isFiltered`; offline, a search is an error.
 */
const useRecipeSearch = (query: string, sort: RecipeSortKey, { filters = {}, ingredientIds = [], isFiltered = false }: RecipeSearchOptions = {}) => {
  const q = useDebouncedValue(query.trim(), SEARCH_DELAY_MS)
  const ids = sortedIds(ingredientIds)
  const search = useInfiniteQuery({
    ...recipeSearchOptions({ filters, ingredientIds: ids, q, sort }),
    enabled: q !== '' || ids.length > 0 || isFiltered,
    placeholderData: keepPreviousData,
  })
  const isTyped = query.trim() !== '' || ids.length > 0 || isFiltered
  // Offline, only the results already read are shown, not those of another search.
  const isUnavailable = !useIsOnline() && isTyped && (search.data === undefined || search.isPlaceholderData)

  return {
    // A failed next page keeps the results already shown.
    isError: isUnavailable || (search.isError && !search.isFetchNextPageError),
    isLoading: isTyped && search.isPending && !isUnavailable,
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

/** The parameters of a search by text, ingredients and filters, kept the same object while they do not change. */
const useSameSearch = (search: ReturnType<typeof searchQueryOf>) => {
  const [same, setSame] = useState(search)

  if (JSON.stringify(same) !== JSON.stringify(search)) {
    setSame(search)
  }

  return same
}

export { recipeSearchesKey, useRecipeCount, useRecipeSearch }
