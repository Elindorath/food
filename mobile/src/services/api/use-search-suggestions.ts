import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { suggestSearchesQueryOptions } from './gen/hooks/useSuggestSearches'
import { typedQuery } from './typed-query'

const SUGGESTION_DELAY_MS = 250

/**
 * The recipes and ingredients with a word starting with `text`, once typing pauses, the previous ones meanwhile;
 * `undefined` while `text` is blank, before the first answer or when the API fails.
 */
export const useSearchSuggestions = (text: string) => {
  const q = useDebouncedValue(text.trim(), SUGGESTION_DELAY_MS)
  const suggestions = useQuery({ ...suggestSearchesQueryOptions({ query: { q } }), ...typedQuery, enabled: q !== '', placeholderData: keepPreviousData })

  return text.trim() === '' ? undefined : suggestions.data
}
