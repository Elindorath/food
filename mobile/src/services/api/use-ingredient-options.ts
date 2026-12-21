import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { listIngredientsQueryOptions } from './gen/hooks/useListIngredients'

const INGREDIENT_SUGGESTIONS = 20
const INGREDIENT_QUERY_DELAY_MS = 250

/** The ingredients matching the typed text, once typing pauses. */
export const useIngredientOptions = (query: string) => {
  const q = useDebouncedValue(query.trim(), INGREDIENT_QUERY_DELAY_MS)
  const { data: ingredientPage } = useQuery({
    ...listIngredientsQueryOptions({ query: { limit: INGREDIENT_SUGGESTIONS, q } }),
    enabled: q !== '',
    placeholderData: keepPreviousData,
  })

  return q === '' ? [] : (ingredientPage?.items ?? [])
}
