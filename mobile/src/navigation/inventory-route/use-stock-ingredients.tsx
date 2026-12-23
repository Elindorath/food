import { useState } from 'react'

import { proposedUnitCode } from '@/components/recipe/shown-quantity'
import { useAisleStorageLocations } from '@/services/api/use-aisle-kinds'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'
import { useUnits } from '@/services/api/use-units'

import { useNewIngredient } from '../new-ingredient/new-ingredient'

import type { StockSuggestion } from '@/components/stock/stock'
import type { StockItemAutocompleteProps } from '@/components/stock/stock-item-autocomplete'
import type { Ingredient } from '@/services/api/gen/types/Ingredient'

/** The ingredients matching the typed text, and the sheet that creates one; each comes with the location proposed from its aisle, and its usual unit in the chosen system. */
export const useStockIngredients = () => {
  const [query, setQuery] = useState('')
  const ingredients = useIngredientOptions(query)
  const { data: locations } = useAisleStorageLocations()
  const { data: units = [] } = useUnits()
  const ingredientSheet = useNewIngredient()

  const toSuggestion = ({ id, name, defaultAisleCode, defaultUnitCode, unitCodes }: Ingredient): StockSuggestion => {
    return { id, name, location: locations?.get(defaultAisleCode), unitCode: proposedUnitCode(defaultUnitCode, units, unitCodes) }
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
