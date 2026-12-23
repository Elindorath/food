import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { searchRecipes } from './gen/clients/searchRecipes'
import { toRecipeSummary } from './to-recipe-summary'

import type { InfiniteData } from '@tanstack/react-query'

import type { SearchPreferenceQuery } from '@/account/search-preferences'

import type { RecipeSearchPage } from './gen/types/RecipeSearchPage'
import type { RecipeSortKey } from './gen/types/RecipeSort'

const SEARCH_DELAY_MS = 250

/** Prefix of the key of every recipe search, to refresh them once a recipe changes. */
const recipeSearchesKey = [{ url: '/recipes' }] as const

type RecipeSearch = {
  ingredientIds: string[];
  preferences: SearchPreferenceQuery;
  q: string;
  sort: RecipeSortKey;
}

/** The pages of a search by text, ingredients or both, within `preferences`; the first page has no cursor. */
const recipeSearchOptions = ({ ingredientIds, preferences, q, sort }: RecipeSearch) => {
  return infiniteQueryOptions({
    initialPageParam: '',
    queryKey: [...recipeSearchesKey, { ...preferences, ingredientIds, q, sort }],
    select: selectResults,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = pageParam === '' ? {} : { cursor: pageParam }
      const text = q === '' ? {} : { q }
      const ingredients = ingredientIds.length === 0 ? {} : { ingredientIds }

      return searchRecipes({ query: { ...cursor, ...text, ...ingredients, ...preferences, sort }, signal }).unwrap()
    },
    getNextPageParam: (page) => {
      return page.nextCursor ?? undefined
    },
  })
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

/**
 * The recipes matching the typed text once typing pauses, and having one of `ingredientIds`, page after page;
 * `preferences` leave recipes out. Without text nor ingredients, there is no search.
 */
const useRecipeSearch = (query: string, sort: RecipeSortKey, { ingredientIds = [], preferences = {} }: Partial<Pick<RecipeSearch, 'ingredientIds' | 'preferences'>> = {}) => {
  const q = useDebouncedValue(query.trim(), SEARCH_DELAY_MS)
  // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; the spread made the copy.
  const ids = [...ingredientIds].sort((left, right) => {
    return left.localeCompare(right)
  })
  const search = useInfiniteQuery({
    ...recipeSearchOptions({ ingredientIds: ids, preferences, q, sort }),
    enabled: q !== '' || ids.length > 0,
    placeholderData: keepPreviousData,
  })
  const isTyped = query.trim() !== '' || ids.length > 0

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
