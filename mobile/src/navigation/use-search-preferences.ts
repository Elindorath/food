import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { formatSearchPreference, searchPreferencesOf, toSearchQuery } from '@/account/search-preferences'
import { useSettings } from '@/account/settings'

import type { SearchFilter } from '@/components/search/search-filter-row'

/**
 * The food preferences a search applies, as filters whose « × » leaves one out until `reset`, and as the parameters of
 * the search. An ingredient among `chosenIngredientIds` is not avoided.
 */
export const useSearchPreferences = (chosenIngredientIds: string[] = []) => {
  const { i18n } = useLingui()
  const { settings } = useSettings()
  const [removed, setRemoved] = useState<string[]>([])
  const applied = searchPreferencesOf(settings, chosenIngredientIds).filter(({ key }) => {
    return !removed.includes(key)
  })

  return {
    filters: applied.map((preference): SearchFilter => {
      return {
        label: formatSearchPreference(i18n, preference),
        tone: preference.kind === 'diet' ? undefined : 'exclude',
        onRemove: () => {
          setRemoved([...removed, preference.key])
        },
      }
    }),
    isApplied: applied.length > 0,
    query: toSearchQuery(applied),
    reset: () => {
      setRemoved([])
    },
  }
}
