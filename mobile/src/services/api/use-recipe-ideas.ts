import { useFocusEffect } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'

import { useSettings } from '@/account/settings'
import { filtersOf, toFilterQuery } from '@/components/search/recipe-filters'

import { listRecipeIdeasQueryOptions } from './gen/hooks/useListRecipeIdeas'
import { toRecipeSummary } from './to-recipe-summary'

import type { RecipeIdeas } from './gen/types/RecipeIdeas'

/**
 * The recipes to cook next, chosen by the API from the food preferences, the stock, the planning and what was cooked;
 * undefined until read. Read again each time the screen gets the focus, since any of these may have changed elsewhere.
 */
export const useRecipeIdeas = (today: Temporal.PlainDate) => {
  const { settings } = useSettings()
  // The API does not choose the ideas by season.
  const preferences = { ...filtersOf(settings), season: undefined }
  const ideas = useQuery({
    ...listRecipeIdeasQueryOptions({ query: { ...toFilterQuery(preferences), today: today.toString() } }),
    select: selectIdeas,
  })

  const { refetch } = ideas

  useFocusEffect(useCallback(() => {
    // The first focus joins the read of the mount.
    void refetch({ cancelRefetch: false })
  }, [refetch]))

  return ideas.data
}

const selectIdeas = ({ items }: RecipeIdeas) => {
  return items.map((recipe) => {
    return toRecipeSummary(recipe)
  })
}
