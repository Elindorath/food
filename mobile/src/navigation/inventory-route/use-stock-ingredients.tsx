import { useState } from 'react'

import { useAisleStorageLocations } from '@/services/api/use-aisle-kinds'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'

import { useNewIngredient } from '../new-ingredient/new-ingredient'

import type { StockSuggestion } from '@/components/stock/stock'
import type { StockItemAutocompleteProps } from '@/components/stock/stock-item-autocomplete'
import type { Ingredient } from '@/services/api/gen/types/Ingredient'

/** The ingredients matching the typed text, and the sheet that creates one; each comes with the location proposed from its aisle. */
export const useStockIngredients = () => {
  const [query, setQuery] = useState('')
  const ingredients = useIngredientOptions(query)
  const { data: locations } = useAisleStorageLocations()
  const ingredientSheet = useNewIngredient()

  const toSuggestion = ({ id, name, defaultAisleCode, defaultUnitCode }: Ingredient): StockSuggestion => {
    return { id, name, location: locations?.get(defaultAisleCode), unitCode: defaultUnitCode }
  }

  const onCreateIngredient: NonNullable<StockItemAutocompleteProps['onCreateIngredient']> = (name, start) => {
    ingredientSheet.open(name, (ingredient) => {
      start(toSuggestion(ingredient))
    })
  }

  return { onCreateIngredient, onQueryChange: setQuery, sheet: ingredientSheet.sheet, suggestions: ingredients.map((ingredient) => {
    return toSuggestion(ingredient)
  }) }
}
