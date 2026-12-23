import { useState } from 'react'

import { useIngredientOptions } from '@/services/api/use-ingredient-options'

import { useNewIngredient } from '../new-ingredient/new-ingredient'

import type { Ingredient } from '@/services/api/gen/types/Ingredient'

/** The ingredients matching the typed text, and the sheet that creates one; `add` puts the chosen one in the list. */
export const useShoppingIngredients = (add: (ingredient: Ingredient) => void) => {
  const [query, setQuery] = useState('')
  const suggestions = useIngredientOptions(query)
  const ingredientSheet = useNewIngredient()

  return {
    onQueryChange: setQuery,
    sheet: ingredientSheet.sheet,
    suggestions,
    onAddIngredient: (id: string) => {
      const ingredient = suggestions.find((suggestion) => {
        return suggestion.id === id
      })

      if (ingredient !== undefined) {
        add(ingredient)
      }
    },
    onCreateIngredient: (name: string) => {
      ingredientSheet.open(name, (ingredient) => {
        add(ingredient)
      })
    },
  }
}
