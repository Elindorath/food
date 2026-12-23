import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'

import { wordStartRange } from '@/components/search/word-start-range'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { useIsOnline } from '../network/use-is-online'

import { listIngredientsQueryKey, listIngredientsQueryOptions } from './gen/hooks/useListIngredients'
import { typedQuery } from './typed-query'

import type { QueryClient } from '@tanstack/react-query'

import type { Ingredient } from './gen/types/Ingredient'
import type { IngredientPage } from './gen/types/IngredientPage'

const INGREDIENT_SUGGESTIONS = 20
const INGREDIENT_QUERY_DELAY_MS = 250

/** The ingredients matching the typed text, once typing pauses; offline, among those already read. */
export const useIngredientOptions = (query: string) => {
  const queryClient = useQueryClient()
  const isOnline = useIsOnline()
  const q = useDebouncedValue(query.trim(), INGREDIENT_QUERY_DELAY_MS)
  const { data: ingredientPage } = useQuery({
    ...listIngredientsQueryOptions({ query: { limit: INGREDIENT_SUGGESTIONS, q } }),
    ...typedQuery,
    enabled: q !== '',
    placeholderData: keepPreviousData,
  })

  if (q === '') {
    return []
  }

  return isOnline ? (ingredientPage?.items ?? []) : ingredientsRead(queryClient, q)
}

/** The ingredients on the device, those of the recipes and of earlier searches, with a word starting with `text`. */
const ingredientsRead = (queryClient: QueryClient, text: string) => {
  const reads = queryClient.getQueriesData<Ingredient[] | IngredientPage>({ queryKey: listIngredientsQueryKey() })
  const ingredients = new Map(reads.flatMap(([, read = []]) => {
    return Array.isArray(read) ? read : read.items
  }).map((ingredient) => {
    return [ingredient.id, ingredient]
  }))

  return ingredients.values()
    .filter(({ name }) => {
      return wordStartRange(name, text) !== undefined
    })
    .toArray()
    // eslint-disable-next-line unicorn/no-array-sort -- Hermes has no `Array#toSorted`; `toArray` made the copy.
    .sort((first, second) => {
      return first.name.localeCompare(second.name)
    })
    .slice(0, INGREDIENT_SUGGESTIONS)
}
